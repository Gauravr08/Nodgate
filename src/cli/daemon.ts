import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { closeSync, mkdirSync, openSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import type { JSONRPCMessage } from "@modelcontextprotocol/sdk/types.js";
import { nodgateHome } from "../home.js";
import { startCore } from "./start.js";

// Shared mode: `nodgate start --shared` does not run a gateway itself. It makes sure
// one background gateway (the daemon) is running for the config, and then only relays
// messages between the client's stdio and the daemon's /mcp endpoint. Every client
// that points at the same config therefore shares one set of downstream servers, one
// audit log writer and one dashboard. The daemon exits by itself when the last
// client has gone.

/** How long the daemon outlives its last client: long enough to survive a client restart. */
const IDLE_MS = 30_000;
/** How long a new daemon waits for its first client. */
const FIRST_CLIENT_MS = 60_000;
/** How long a bridge waits for the daemon to come up (downstream servers may be slow to start). */
const STARTUP_MS = 90_000;

export interface DaemonState {
  pid: number;
  /** null while the daemon is still starting. */
  port: number | null;
  token: string;
  configPath: string;
  startedTs: number;
}

function daemonDir(): string {
  return path.join(nodgateHome(), "daemons");
}

/** One state file per config, so two configs can each have a daemon. */
export function daemonStatePath(configPath: string): string {
  const key = createHash("sha256").update(path.resolve(configPath)).digest("hex").slice(0, 16);
  return path.join(daemonDir(), `${key}.json`);
}

function readState(file: string): DaemonState | null {
  try {
    return JSON.parse(readFileSync(file, "utf8")) as DaemonState;
  } catch {
    return null;
  }
}

function pidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === "EPERM";
  }
}

async function healthy(s: DaemonState): Promise<boolean> {
  if (s.port === null) return false;
  try {
    const res = await fetch(`http://127.0.0.1:${s.port}/api/health`, { signal: AbortSignal.timeout(2_000) });
    const body = (await res.json()) as { pid?: number };
    return body.pid === s.pid; // the port could have been taken over by something else
  } catch {
    return false;
  }
}

/** A state file can outlive its daemon (a crash, a kill): it counts only if the daemon behind it answers. */
async function live(s: DaemonState, now = Date.now()): Promise<boolean> {
  if (!pidAlive(s.pid)) return false;
  if (s.port === null) return now - s.startedTs < STARTUP_MS;
  return healthy(s);
}

/** Every daemon that is up, for `nodgate status`. */
export async function listDaemons(): Promise<DaemonState[]> {
  let files: string[] = [];
  try {
    files = readdirSync(daemonDir()).filter((f) => f.endsWith(".json"));
  } catch {
    return [];
  }
  const out: DaemonState[] = [];
  for (const f of files) {
    const s = readState(path.join(daemonDir(), f));
    if (s && (await healthy(s))) out.push(s);
  }
  return out;
}

/**
 * Asks the shared gateways to exit: the one for `configPath`, or all of them. Used by
 * `nodgate stop`, and by `connect` so a gateway that is already running does not go
 * on serving the old list of servers. Returns the ones that stopped.
 */
export async function stopDaemons(configPath?: string, waitMs = 10_000): Promise<DaemonState[]> {
  const wanted = configPath === undefined ? null : path.resolve(configPath);
  const stopped: DaemonState[] = [];
  for (const d of await listDaemons()) {
    if (wanted !== null && path.resolve(d.configPath) !== wanted) continue;
    try {
      await fetch(`http://127.0.0.1:${d.port}/mcp`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${d.token}`, "x-nodgate-stop": "1" },
        signal: AbortSignal.timeout(2_000),
      });
    } catch {
      continue;
    }
    const deadline = Date.now() + waitMs;
    while ((await healthy(d)) && Date.now() < deadline) await sleep(100);
    if (!(await healthy(d))) stopped.push(d);
  }
  return stopped;
}

export interface DaemonHandle {
  state: DaemonState;
  sessions(): number;
  close(): Promise<void>;
}

/**
 * Runs the shared gateway for `configPath`, or returns null if one is already
 * running. Claiming the state file with an exclusive create is what stops two
 * clients that start at the same moment from each launching a daemon.
 */
export async function runDaemon(
  configPath: string,
  opts: { idleMs?: number; firstClientMs?: number; onExit?: () => void } = {},
): Promise<DaemonHandle | null> {
  const file = daemonStatePath(configPath);
  mkdirSync(path.dirname(file), { recursive: true });
  const state: DaemonState = { pid: process.pid, port: null, token: "", configPath: path.resolve(configPath), startedTs: Date.now() };
  for (let attempt = 0; ; attempt++) {
    try {
      writeFileSync(file, JSON.stringify(state), { flag: "wx", mode: 0o600 });
      break;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "EEXIST" || attempt >= 2) throw e;
      const other = readState(file);
      if (other && (await live(other))) return null;
      rmSync(file, { force: true }); // left behind by a daemon that is gone
    }
  }

  let idle: NodeJS.Timeout | undefined;
  let closed = false;
  const close = async (): Promise<void> => {
    if (closed) return;
    closed = true;
    clearTimeout(idle);
    if (readState(file)?.pid === process.pid) rmSync(file, { force: true });
    await core?.close();
    opts.onExit?.();
  };
  const arm = (ms: number): void => {
    clearTimeout(idle);
    idle = setTimeout(() => void close(), ms);
  };

  let core: Awaited<ReturnType<typeof startCore>> | undefined;
  try {
    core = await startCore(configPath, {
      onSessions: (n) => (n === 0 ? arm(opts.idleMs ?? IDLE_MS) : clearTimeout(idle)),
      onStop: () => void close(),
    });
  } catch (e) {
    rmSync(file, { force: true });
    throw e;
  }
  state.port = core.dashboardPort;
  state.token = core.http!.token;
  writeFileSync(file, JSON.stringify(state), { mode: 0o600 });
  arm(opts.firstClientMs ?? FIRST_CLIENT_MS);
  console.error(`[nodgate] shared gateway ready (pid ${process.pid}, ${Object.keys(core.config.servers).length} downstream servers)`);
  return { state, sessions: () => core!.http!.count(), close };
}

function spawnDaemon(configPath: string): void {
  const cli = fileURLToPath(new URL("./index.js", import.meta.url));
  mkdirSync(nodgateHome(), { recursive: true });
  // The daemon outlives this process, so its log goes to a file, not to our stderr.
  const log = openSync(path.join(nodgateHome(), "daemon.log"), "a");
  try {
    spawn(process.execPath, [cli, "daemon", "--config", configPath], {
      detached: true, stdio: ["ignore", log, log], windowsHide: true,
    }).unref();
  } finally {
    closeSync(log);
  }
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** Finds the daemon for this config, starting one if there is none. */
export async function ensureDaemon(
  configPath: string,
  launch: (configPath: string) => void = spawnDaemon,
  timeoutMs = STARTUP_MS,
): Promise<DaemonState> {
  const file = daemonStatePath(configPath);
  const deadline = Date.now() + timeoutMs;
  let launchedAt = 0;
  while (Date.now() < deadline) {
    const s = readState(file);
    if (s && (await healthy(s))) return s;
    if ((!s || !(await live(s))) && Date.now() - launchedAt > 5_000) {
      if (s) rmSync(file, { force: true });
      launch(path.resolve(configPath));
      launchedAt = Date.now();
    }
    await sleep(150);
  }
  throw new Error(`the shared gateway did not come up within ${Math.round(timeoutMs / 1000)}s. See ${path.join(nodgateHome(), "daemon.log")}`);
}

/**
 * Relays MCP messages between a client on stdio and the daemon. It does not read
 * them: initialization, tool calls and approval questions all pass straight through,
 * so the client is in effect talking to the daemon.
 */
export async function runBridge(
  configPath: string,
  opts: { stdio?: Transport; launch?: (configPath: string) => void; onExit?: (code: number) => void } = {},
): Promise<void> {
  const daemon = await ensureDaemon(configPath, opts.launch);
  const upstream = new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${daemon.port}/mcp`), {
    requestInit: { headers: { Authorization: `Bearer ${daemon.token}` } },
  });
  const stdio = opts.stdio ?? new StdioServerTransport();

  let done = false;
  const finish = async (code: number): Promise<void> => {
    if (done) return;
    done = true;
    await upstream.terminateSession().catch(() => {}); // tells the daemon this client has gone
    await upstream.close().catch(() => {});
    await stdio.close().catch(() => {});
    opts.onExit?.(code);
  };

  stdio.onmessage = (m: JSONRPCMessage) => {
    upstream.send(m).catch((e: Error) => {
      console.error(`[nodgate] lost the shared gateway: ${e.message}`);
      void finish(1);
    });
  };
  upstream.onmessage = (m: JSONRPCMessage) => {
    // A client's own transport is told the agreed protocol version after initialize and
    // sends it as a header from then on. Nothing tells this one, so read it in passing.
    const version = (m as { result?: { protocolVersion?: unknown } }).result?.protocolVersion;
    if (typeof version === "string") upstream.setProtocolVersion(version);
    stdio.send(m).catch(() => void finish(1));
  };
  stdio.onclose = () => void finish(0);
  upstream.onclose = () => void finish(1);
  upstream.onerror = (e) => console.error(`[nodgate] shared gateway: ${e.message}`);

  await upstream.start();
  await stdio.start();
}

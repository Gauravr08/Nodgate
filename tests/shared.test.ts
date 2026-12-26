import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { ElicitRequestSchema, type CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { daemonStatePath, ensureDaemon, listDaemons, runBridge, runDaemon, stopDaemons, type DaemonHandle } from "../src/cli/daemon.js";
import { AuditStore } from "../src/audit/store.js";

const fixture = path.resolve("tests/fixtures/echo-server.mjs").replace(/\\/g, "/");

let dir: string;
let configPath: string;
let dbPath: string;
let prevHome: string | undefined;
const daemons: DaemonHandle[] = [];

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "nodgate-sh-"));
  dbPath = path.join(dir, "audit.db").replace(/\\/g, "/");
  configPath = path.join(dir, "nodgate.yaml");
  writeFileSync(configPath, `
servers:
  echo:
    command: ${JSON.stringify(process.execPath)}
    args: [${JSON.stringify(fixture)}]
defaults: { action: approve }
policies:
  - match: { server: echo, tool: echo }
    action: allow
approval_timeout_ms: 3000
dashboard: { port: 0 }
audit: { db_path: ${JSON.stringify(dbPath)} }
`);
  prevHome = process.env.NODGATE_HOME;
  process.env.NODGATE_HOME = path.join(dir, "home");
});

afterEach(async () => {
  for (const d of daemons.splice(0)) await d.close();
  if (prevHome === undefined) delete process.env.NODGATE_HOME;
  else process.env.NODGATE_HOME = prevHome;
});

async function daemon(opts: Parameters<typeof runDaemon>[1] = {}): Promise<DaemonHandle> {
  const d = await runDaemon(configPath, { idleMs: 60_000, ...opts });
  if (d === null) throw new Error("expected to start a daemon");
  daemons.push(d);
  return d;
}

function httpClient(d: DaemonHandle, name: string, capabilities: object = {}) {
  const transport = new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${d.state.port}/mcp`), {
    requestInit: { headers: { Authorization: `Bearer ${d.state.token}` } },
  });
  const client = new Client({ name, version: "0" }, { capabilities });
  return { client, transport };
}

describe("shared gateway over HTTP", () => {
  it("serves several clients from one gateway and counts them", async () => {
    const d = await daemon();
    const a = httpClient(d, "a");
    const b = httpClient(d, "b");
    await a.client.connect(a.transport);
    await b.client.connect(b.transport);
    expect(d.sessions()).toBe(2);
    for (const c of [a.client, b.client]) {
      expect((await c.listTools()).tools.map((t) => t.name)).toContain("echo");
      const res = (await c.callTool({ name: "echo", arguments: { message: "hi" } })) as CallToolResult;
      expect(JSON.stringify(res.content)).toContain("hi");
    }
    await a.transport.terminateSession();
    await a.client.close();
    await vi.waitFor(() => expect(d.sessions()).toBe(1));
    await b.transport.terminateSession();
    await b.client.close();
    await d.close();
    const audit = new AuditStore(dbPath);
    expect(audit.query()).toHaveLength(2); // both clients' calls, one log
    audit.close();
  }, 30000);

  it("turns away a caller without the token, a browser, and a session it does not know", async () => {
    const d = await daemon();
    const url = `http://127.0.0.1:${d.state.port}/mcp`;
    const init = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "x", version: "0" } } });
    const post = (headers: Record<string, string>) =>
      fetch(url, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...headers }, body: init });
    const auth = { authorization: `Bearer ${d.state.token}` };

    expect((await post({})).status).toBe(401);
    expect((await post({ authorization: "Bearer wrong" })).status).toBe(401);
    expect((await post({ ...auth, origin: "http://evil.example" })).status).toBe(403);
    expect((await post({ ...auth, origin: `http://127.0.0.1:${d.state.port}` })).status).toBe(403);
    expect((await post({ ...auth, "mcp-session-id": "no-such-session" })).status).toBe(404);
    expect((await fetch(url, { headers: auth })).status).toBe(400); // a stream with no session
    expect(d.sessions()).toBe(0);

    const ok = await post(auth);
    expect(ok.status).toBe(200);
    expect(ok.headers.get("mcp-session-id")).toBeTruthy();
    await ok.body?.cancel();
  }, 30000);

  it("asks the client that made the call, not the other one", async () => {
    const d = await daemon();
    const asked: string[] = [];
    const join = async (name: string) => {
      const c = httpClient(d, name, { elicitation: {} });
      c.client.setRequestHandler(ElicitRequestSchema, async () => {
        asked.push(name);
        return { action: "accept", content: { decision: "Allow once" } };
      });
      await c.client.connect(c.transport);
      return c;
    };
    const a = await join("a");
    const b = await join("b");
    const res = (await b.client.callTool({ name: "danger", arguments: { target: "x" } })) as CallToolResult;
    expect(JSON.stringify(res.content)).toContain("boom x");
    expect(asked).toEqual(["b"]);
    for (const c of [a, b]) {
      await c.transport.terminateSession();
      await c.client.close();
    }
  }, 30000);
});

describe("daemon lifecycle", () => {
  it("records itself, refuses to run twice for one config, and cleans up on close", async () => {
    const d = await daemon();
    const file = daemonStatePath(configPath);
    const onDisk = JSON.parse(readFileSync(file, "utf8"));
    expect(onDisk).toMatchObject({ pid: process.pid, port: d.state.port, token: d.state.token });
    expect(d.state.token).toMatch(/^[0-9a-f]{64}$/);
    expect((await listDaemons()).map((s) => s.port)).toEqual([d.state.port]);

    await expect(runDaemon(configPath)).resolves.toBeNull();

    await d.close();
    expect(existsSync(file)).toBe(false);
    expect(await listDaemons()).toEqual([]);
  }, 30000);

  it("replaces a state file left behind by a daemon that is gone", async () => {
    const file = daemonStatePath(configPath);
    await daemon().then((d) => d.close());
    writeFileSync(file, JSON.stringify({ pid: 2 ** 22 + 12345, port: 1, token: "x", configPath, startedTs: Date.now() }));
    const d = await daemon();
    expect(JSON.parse(readFileSync(file, "utf8")).pid).toBe(process.pid);
    expect(d.state.port).not.toBe(1);
  }, 30000);

  it("exits by itself when its last client has gone, and when nobody ever connects", async () => {
    let exited = 0;
    const d = await daemon({ idleMs: 150, firstClientMs: 60_000, onExit: () => { exited++; } });
    const c = httpClient(d, "only");
    await c.client.connect(c.transport);
    await new Promise((r) => setTimeout(r, 300));
    expect(exited).toBe(0); // a connected client keeps it up
    await c.transport.terminateSession();
    await c.client.close();
    await vi.waitFor(() => expect(exited).toBe(1), { timeout: 5000 });
    expect(existsSync(daemonStatePath(configPath))).toBe(false);

    let lonely = 0;
    await daemon({ firstClientMs: 100, onExit: () => { lonely++; } });
    await vi.waitFor(() => expect(lonely).toBe(1), { timeout: 5000 });
  }, 30000);
});

describe("nodgate stop", () => {
  it("stops the gateway for one config and leaves a stranger without the token unable to", async () => {
    let exited = 0;
    const d = await daemon({ onExit: () => { exited++; } });
    const url = `http://127.0.0.1:${d.state.port}/mcp`;
    const stop = (headers: Record<string, string>) => fetch(url, { method: "DELETE", headers: { "x-nodgate-stop": "1", ...headers } });
    expect((await stop({})).status).toBe(401);
    expect((await stop({ authorization: `Bearer ${d.state.token}`, origin: "http://evil.example" })).status).toBe(403);
    expect(exited).toBe(0);

    expect(await stopDaemons(path.join(dir, "another.yaml"))).toEqual([]); // not this config
    expect(exited).toBe(0);

    const stopped = await stopDaemons(configPath);
    expect(stopped.map((s) => s.pid)).toEqual([process.pid]);
    await vi.waitFor(() => expect(exited).toBe(1)); // it finishes closing its servers after it stops answering
    expect(existsSync(daemonStatePath(configPath))).toBe(false);
    expect(await stopDaemons()).toEqual([]);
  }, 30000);
});

describe("bridge (start --shared)", () => {
  // Stands in for spawning a detached process: starts the daemon in this one.
  const launchHere = (launched: string[]) => (p: string) => {
    launched.push(p);
    void runDaemon(p, { idleMs: 60_000 }).then((d) => { if (d) daemons.push(d); });
  };

  async function bridged(launched: string[], capabilities: object = {}) {
    const [clientT, stdioT] = InMemoryTransport.createLinkedPair();
    let exitCode: number | undefined;
    await runBridge(configPath, { stdio: stdioT, launch: launchHere(launched), onExit: (c) => { exitCode = c; } });
    const client = new Client({ name: "bridged", version: "0" }, { capabilities });
    return { client, clientT, exit: () => exitCode };
  }

  it("starts the daemon once, and a second client joins the same one", async () => {
    const launched: string[] = [];
    const a = await bridged(launched);
    await a.client.connect(a.clientT);
    const b = await bridged(launched);
    await b.client.connect(b.clientT);
    expect(launched).toEqual([path.resolve(configPath)]);
    expect(daemons).toHaveLength(1);
    await vi.waitFor(() => expect(daemons[0].sessions()).toBe(2));

    const res = (await b.client.callTool({ name: "echo", arguments: { message: "over the bridge" } })) as CallToolResult;
    expect(JSON.stringify(res.content)).toContain("over the bridge");

    await a.client.close();
    await vi.waitFor(() => expect(a.exit()).toBe(0));
    await vi.waitFor(() => expect(daemons[0].sessions()).toBe(1)); // leaving told the daemon
    await b.client.close();
  }, 30000);

  it("carries an approval question to the client and the answer back", async () => {
    const c = await bridged([], { elicitation: {} });
    let question = "";
    c.client.setRequestHandler(ElicitRequestSchema, async (req) => {
      question = req.params.message;
      return { action: "accept", content: { decision: "Deny" } };
    });
    await c.client.connect(c.clientT);
    const res = (await c.client.callTool({ name: "danger", arguments: { target: "prod" } })) as CallToolResult;
    expect(question).toContain("the agent wants to call echo › danger");
    expect(res.isError).toBe(true);
    expect(JSON.stringify(res.content)).toContain("The user denied it");
    await c.client.close();
  }, 30000);

  it("gives up with a pointer to the log when the daemon never comes up", async () => {
    await expect(ensureDaemon(configPath, () => {}, 400)).rejects.toThrow(/did not come up within .*daemon\.log/);
  });
});

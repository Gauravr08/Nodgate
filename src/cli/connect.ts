import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir, platform } from "node:os";
import { nodgateHome } from "../home.js";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { isMap, parseDocument, stringify } from "yaml";
import { parseConfigText } from "../config/load.js";
import type { ServerConfig } from "../config/schema.js";
import { PACKAGE_NAME, VERSION } from "../version.js";

// Spelled out here, not imported from hook.ts: that module opens the audit database.
const HOOK_SERVER = "claude-code";

/** The name nodgate registers itself under in a client's MCP config. */
export const ENTRY = "nodgate";

export interface McpServerEntry {
  command?: string;
  args?: string[];
  env?: Record<string, string>;
  type?: string;
  url?: string;
  headers?: Record<string, string>;
}

interface ServerHolder {
  mcpServers?: Record<string, McpServerEntry>;
}

export interface ClientConfig extends ServerHolder {
  /** Claude Code keeps servers added with the default (local) scope here, keyed by project path. */
  projects?: Record<string, ServerHolder>;
  [k: string]: unknown;
}

export type ClientKind = "claude-desktop" | "claude-code" | "cursor";
export const CLIENT_KINDS: ClientKind[] = ["claude-code", "claude-desktop", "cursor"];

export function defaultHome(): string {
  return nodgateHome();
}

export function defaultConfigPath(): string {
  return path.join(defaultHome(), "nodgate.yaml");
}

export function defaultClientConfigPath(client: ClientKind): string {
  const home = homedir();
  switch (client) {
    case "claude-desktop":
      if (platform() === "win32")
        return path.join(
          process.env.APPDATA ?? path.join(home, "AppData", "Roaming"),
          "Claude",
          "claude_desktop_config.json",
        );
      if (platform() === "darwin")
        return path.join(home, "Library", "Application Support", "Claude", "claude_desktop_config.json");
      return path.join(home, ".config", "Claude", "claude_desktop_config.json");
    case "claude-code":
      return path.join(home, ".claude.json");
    case "cursor":
      return path.join(home, ".cursor", "mcp.json");
  }
}

function selfCliPath(): string {
  return fileURLToPath(new URL("./index.js", import.meta.url));
}

/** True for an entry that already launches nodgate: it must never be nested behind itself. */
/** Windows paths are written with either slash and in any case; both spellings are one file. */
const samePath = (a: string, b: string): boolean => {
  const norm = (p: string) => p.replace(/\\/g, "/").replace(/\/+$/, "");
  return platform() === "win32" ? norm(a).toLowerCase() === norm(b).toLowerCase() : norm(a) === norm(b);
};

export function isSelf(name: string, entry: McpServerEntry, cliPath = selfCliPath()): boolean {
  if (name === ENTRY) return true;
  return (entry.args ?? []).some((a) => samePath(a, cliPath) || a === PACKAGE_NAME || a.startsWith(`${PACKAGE_NAME}@`));
}

/**
 * Which of a client's servers nodgate can front. A local command and a Streamable
 * HTTP url are supported; anything else (the legacy SSE transport, an entry with
 * neither) stays in the client config untouched rather than being silently dropped.
 */
export function partitionServers(servers: Record<string, McpServerEntry> | undefined): {
  migrated: Record<string, object>;
  unsupported: Record<string, McpServerEntry>;
  self: Record<string, McpServerEntry>;
} {
  const migrated: Record<string, object> = {};
  const unsupported: Record<string, McpServerEntry> = {};
  const self: Record<string, McpServerEntry> = {};
  for (const [name, s] of Object.entries(servers ?? {})) {
    if (isSelf(name, s)) self[name] = s;
    else if (typeof s.command === "string") {
      migrated[name] = { command: s.command, args: s.args ?? [], env: s.env ?? {} };
    } else if (typeof s.url === "string" && s.type !== "sse") {
      migrated[name] = s.headers ? { url: s.url, headers: s.headers } : { url: s.url };
    } else {
      unsupported[name] = s;
    }
  }
  return { migrated, unsupported, self };
}

const STARTER_HEADER = `# nodgate.yaml: which tool calls your AI agents may make.
# Rules are checked top to bottom and the first match decides.
# Edit this file or use the dashboard's Policy tab; changes apply without a restart.

`;

// Tool-name prefixes that say "this only looks something up". Kept short on purpose:
// "query" and "run" are left out because such tools often change things.
export const READ_ONLY_TOOLS = "{get,list,read,search,find,fetch,describe,view,show}[-_A-Z]*";

const STARTER_POLICY = `
defaults:
  action: approve            # anything no rule below matches: ask you first

policies:
  # Never pass anything that looks like a credential to a tool.
  - match: { args_contain_secret: true }
    action: deny
  # Tools whose names say they only look things up run without asking.
  # Their results are still scanned, and a suspicious one stops to ask you.
  # Delete this rule if you would rather be asked about every call.
  - match: { tool: "${READ_ONLY_TOOLS}" }
    action: allow
`;

/** A new config: the given servers plus a starter policy that is safe to run as-is. */
export function starterConfigText(servers: Record<string, object>): string {
  return STARTER_HEADER + stringify({ servers }) + STARTER_POLICY;
}

/**
 * Adds servers to an existing config, keeping its comments. A server already present
 * with the same definition is left alone; a different one under the same name is
 * added as `<name>-<suffix>` so neither is lost.
 */
export function mergeServers(
  yamlText: string,
  servers: Record<string, object>,
  suffix: string,
): { text: string; names: Record<string, string> } {
  const doc = parseDocument(yamlText);
  if (!isMap(doc.get("servers", true))) doc.set("servers", doc.createNode({}));
  // An empty `servers: {}` is written inline; one server per block reads better once there are some.
  (doc.get("servers", true) as { flow?: boolean }).flow = false;
  const existing = ((doc.toJS() as { servers?: Record<string, unknown> }).servers ?? {}) as Record<string, unknown>;
  const names: Record<string, string> = {};
  let changed = false;
  for (const [name, def] of Object.entries(servers)) {
    let target = name;
    if (name in existing && !isDeepStrictEqual(existing[name], def)) {
      target = `${name}-${suffix}`;
      for (let n = 2; target in existing && !isDeepStrictEqual(existing[target], def); n++) target = `${name}-${suffix}-${n}`;
    }
    names[name] = target;
    if (target in existing) continue;
    doc.setIn(["servers", target], doc.createNode(def));
    existing[target] = def;
    changed = true;
  }
  return { text: changed ? doc.toString({ lineWidth: 0 }) : yamlText, names };
}

export interface LaunchOptions {
  cliPath?: string;
  os?: NodeJS.Platform;
}

/**
 * How a client should start nodgate. Run through npx, the package is in a cache that
 * can be cleared, so the client is given a pinned `npx` command; otherwise it gets
 * this installation's absolute path, which needs no network and starts faster.
 */
export function launchEntry(configPath: string, opts: LaunchOptions = {}): McpServerEntry {
  const cliPath = opts.cliPath ?? selfCliPath();
  // --shared: every client that is connected uses one gateway and one dashboard.
  const args = ["start", "--shared", "--config", configPath];
  if (/[\\/]_npx[\\/]/.test(cliPath)) {
    const npx = ["-y", `${PACKAGE_NAME}@${VERSION}`, ...args];
    // On Windows npx is a .cmd shim, which a client cannot spawn without a shell.
    return (opts.os ?? platform()) === "win32" ? { command: "cmd", args: ["/c", "npx", ...npx] } : { command: "npx", args: npx };
  }
  if (!existsSync(cliPath)) {
    throw new Error(`cannot find the built CLI at ${cliPath}. Run \`npm run build\` first`);
  }
  return { command: process.execPath, args: [cliPath, ...args] };
}

// ---- Claude Code hook: the same rules in front of the client's built-in tools ----

/** Recognises a hook entry written by any nodgate installation, so it can be replaced or removed. */
const OUR_HOOK = /[\\/]dist[\\/]cli[\\/]index\.js"? hook --config /;

export function claudeSettingsPath(): string {
  return path.join(homedir(), ".claude", "settings.json");
}

/**
 * The command Claude Code runs before each tool call. It is handed to Git Bash or
 * PowerShell depending on the machine, so it is written to mean the same in both:
 * a bare `node`, and forward-slash paths in double quotes.
 */
export function hookCommand(configPath: string, cliPath = selfCliPath()): string {
  if (/[\\/]_npx[\\/]/.test(cliPath)) {
    throw new Error("the hook runs before every tool call, so it needs an installed nodgate rather than npx. Run `npm install -g nodgate`, then `nodgate connect --hooks`");
  }
  const q = (p: string): string => `"${p.replace(/\\/g, "/")}"`;
  return `node ${q(cliPath)} hook --config ${q(configPath)}`;
}

interface HookGroup {
  matcher?: string;
  hooks?: { type?: string; command?: string; timeout?: number }[];
}
type Settings = { hooks?: { PreToolUse?: HookGroup[]; [k: string]: unknown }; [k: string]: unknown };

/** Settings without any nodgate hook; other hooks, and other settings, are untouched. */
export function removeHook(settings: Settings): Settings {
  const groups = settings.hooks?.PreToolUse;
  if (!Array.isArray(groups)) return settings;
  const kept = groups
    .map((g) => ({ ...g, hooks: (g.hooks ?? []).filter((h) => !OUR_HOOK.test(h.command ?? "")) }))
    .filter((g) => g.hooks.length > 0);
  const { PreToolUse: _drop, ...otherEvents } = settings.hooks!;
  const hooks = kept.length ? { ...otherEvents, PreToolUse: kept } : otherEvents;
  const { hooks: _h, ...rest } = settings;
  return Object.keys(hooks).length ? { ...rest, hooks } : rest;
}

/** Settings with exactly one nodgate hook, covering every tool. */
export function installHook(settings: Settings, command: string): Settings {
  const clean = removeHook(settings);
  const ours: HookGroup = { matcher: "*", hooks: [{ type: "command", command, timeout: 10 }] };
  return { ...clean, hooks: { ...clean.hooks, PreToolUse: [...(clean.hooks?.PreToolUse ?? []), ours] } };
}

function readSettings(file: string): Settings | null {
  if (!existsSync(file)) return {};
  try {
    return JSON.parse(readFileSync(file, "utf8")) as Settings;
  } catch (e) {
    log(`${file} is not valid JSON: ${(e as Error).message}`);
    return null;
  }
}

/** Where one moved server came from, so `disconnect` can put it back exactly. */
export interface Moved {
  /** "user", or the Claude Code project key the server was scoped to. */
  scope: string;
  name: string;
  entry: McpServerEntry;
}

export interface ConnectResult {
  next: ClientConfig;
  migrated: Record<string, object>;
  moved: Moved[];
  /** Servers left in the client config because nodgate cannot front them: they bypass it. */
  bypassing: string[];
}

/** Moves a client's servers behind a single nodgate entry. Pure: the caller writes the files. */
export function connectClient(cfg: ClientConfig, kind: ClientKind, cwd: string, launch: McpServerEntry): ConnectResult {
  const next = structuredClone(cfg);
  const holders: { scope: string; holder: ServerHolder }[] = [{ scope: "user", holder: next }];
  if (kind === "claude-code") {
    // Claude Code's default scope is per project; without this most real setups would be missed.
    for (const [key, proj] of Object.entries(next.projects ?? {})) {
      if (samePath(key, cwd) && proj.mcpServers) holders.push({ scope: key, holder: proj });
    }
  }
  const migrated: Record<string, object> = {};
  const moved: Moved[] = [];
  const bypassing: string[] = [];
  for (const { scope, holder } of holders) {
    const parts = partitionServers(holder.mcpServers);
    for (const [name, def] of Object.entries(parts.migrated)) {
      migrated[name] = def; // a project-scoped server overrides a user-scoped one of the same name, as in the client
      moved.push({ scope, name, entry: holder.mcpServers![name] });
    }
    bypassing.push(...Object.keys(parts.unsupported));
    if (holder.mcpServers !== undefined || scope === "user") holder.mcpServers = { ...parts.self, ...parts.unsupported };
  }
  const { [ENTRY]: _old, ...rest } = next.mcpServers ?? {};
  next.mcpServers = { [ENTRY]: launch, ...rest };
  return { next, migrated, moved, bypassing };
}

function toClientEntry(s: ServerConfig | McpServerEntry): McpServerEntry {
  if (s.url !== undefined) return s.headers ? { type: "http", url: s.url, headers: s.headers } : { type: "http", url: s.url };
  return { command: s.command, args: s.args ?? [], env: s.env ?? {} };
}

/**
 * Undoes `connectClient`: removes the nodgate entry and puts servers back. With the
 * record written at connect time each server returns to the scope it came from;
 * without one, every server in nodgate.yaml is restored at user scope.
 */
export function disconnectClient(
  cfg: ClientConfig,
  record: Moved[] | undefined,
  yamlServers: Record<string, ServerConfig>,
): { next: ClientConfig; restored: string[] } {
  const next = structuredClone(cfg);
  const { [ENTRY]: _gone, ...rest } = next.mcpServers ?? {};
  next.mcpServers = rest;
  const restored: string[] = [];
  const put = (holder: ServerHolder, name: string, entry: McpServerEntry): void => {
    holder.mcpServers ??= {};
    if (name in holder.mcpServers) return;
    holder.mcpServers[name] = entry;
    restored.push(name);
  };
  if (record) {
    for (const m of record) put(m.scope === "user" ? next : ((next.projects ??= {})[m.scope] ??= {}), m.name, m.entry);
  } else {
    for (const [name, s] of Object.entries(yamlServers)) put(next, name, toClientEntry(s));
  }
  return { next, restored };
}

type Connections = Record<string, Moved[]>;

function connectionsPath(configPath: string): string {
  return path.join(path.dirname(configPath), "connections.json");
}

function readConnections(configPath: string): Connections {
  try {
    return JSON.parse(readFileSync(connectionsPath(configPath), "utf8")) as Connections;
  } catch {
    return {};
  }
}

/** These files hold whatever tokens the client configs held: keep them private to the user. */
function writePrivate(file: string, text: string): void {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text, { mode: 0o600 });
  try {
    chmodSync(file, 0o600);
  } catch {
    // best effort (no-op on Windows)
  }
}

function backup(file: string): string {
  let dest = `${file}.nodgate-backup-${Date.now()}`;
  for (let n = 2; existsSync(dest); n++) dest = `${file}.nodgate-backup-${Date.now()}-${n}`;
  copyFileSync(file, dest);
  return dest;
}

const log = (msg: string): void => console.error(`[nodgate] ${msg}`);

interface Target {
  kind: ClientKind;
  file: string;
}

function targets(opts: { clients?: ClientKind[]; file?: string }): Target[] | null {
  if (opts.file !== undefined) {
    if (opts.clients?.length !== 1) {
      log("--file needs exactly one --client so nodgate knows the file's format");
      return null;
    }
    return [{ kind: opts.clients[0], file: opts.file }];
  }
  const found = (opts.clients ?? CLIENT_KINDS)
    .map((kind) => ({ kind, file: defaultClientConfigPath(kind) }))
    .filter((t) => existsSync(t.file));
  if (found.length === 0) {
    log(`no client config found (looked for: ${(opts.clients ?? CLIENT_KINDS).join(", ")}). Use --client and --file to point at one`);
    return null;
  }
  return found;
}

function readClient(file: string): ClientConfig | null {
  try {
    return JSON.parse(readFileSync(file, "utf8")) as ClientConfig;
  } catch (e) {
    log(`${file} is not valid JSON: ${(e as Error).message}`);
    return null;
  }
}

export interface ConnectOptions {
  clients?: ClientKind[];
  /** Explicit client config path; needs exactly one entry in `clients`. */
  file?: string;
  config: string;
  dryRun: boolean;
  strict?: boolean;
  cwd?: string;
  /** Overrides how the client starts nodgate (default: this installation). */
  launch?: McpServerEntry;
  /** Also check Claude Code's built-in tools (Bash, Write, Edit...) against the rules. */
  hooks?: boolean;
  /** Claude Code's settings file and the hook command, for tests. */
  settingsFile?: string;
  hookCommand?: string;
}

/** One command from "I have MCP servers" to "they all go through nodgate". */
export function runConnect(opts: ConnectOptions): void {
  const configPath = path.resolve(opts.config);
  const found = targets(opts);
  if (found === null) {
    process.exitCode = 1;
    return;
  }
  let launch: McpServerEntry;
  try {
    launch = opts.launch ?? launchEntry(configPath);
  } catch (e) {
    log((e as Error).message);
    process.exitCode = 1;
    return;
  }

  const isNew = !existsSync(configPath);
  let yamlText = isNew ? starterConfigText({}) : readFileSync(configPath, "utf8");
  const connections = readConnections(configPath);
  const writes: { file: string; next: ClientConfig }[] = [];
  let total = 0;
  let readable = 0;

  for (const t of found) {
    const cfg = readClient(t.file);
    if (cfg === null) {
      process.exitCode = 1;
      if (opts.strict) return;
      continue;
    }
    readable++;
    const res = connectClient(cfg, t.kind, opts.cwd ?? process.cwd(), launch);
    for (const name of res.bypassing) log(`  warning: ${name} uses a transport nodgate cannot front and BYPASSES nodgate`);
    if (opts.strict && (res.bypassing.length || res.moved.some(m => m.scope !== "user"))) {
      log("Strict connection stopped before writing. Resolve unsupported transports or project-scoped servers first.");
      process.exitCode = 1;
      return;
    }
    const count = Object.keys(res.migrated).length;
    const already = isDeepStrictEqual(cfg.mcpServers?.[ENTRY], launch);
    if (count === 0 && already) {
      log(`${t.kind}: already connected`);
      continue;
    }
    const merged = mergeServers(yamlText, res.migrated, t.kind);
    yamlText = merged.text;
    total += count;
    connections[t.file] = [...(connections[t.file] ?? []), ...res.moved];
    writes.push({ file: t.file, next: res.next });
    log(`${t.kind}: ${count} server${count === 1 ? "" : "s"} moved behind nodgate${count ? ` (${Object.keys(res.migrated).join(", ")})` : ""}`);
    for (const [from, to] of Object.entries(merged.names)) {
      if (from !== to) log(`  ${from} is saved as ${to}: nodgate.yaml already has a different server named ${from}`);
    }
    const projectScoped = res.moved.filter((m) => m.scope !== "user").length;
    if (projectScoped) log(`  ${projectScoped} of them were scoped to this project; through nodgate they are available in every project`);
    for (const [name, s] of Object.entries(res.migrated)) {
      if ("url" in s && !("headers" in s)) log(`  note: ${name} is a remote server with no auth headers; if it needs a login, run \`nodgate login ${merged.names[name]}\``);
    }
  }

  // Fail closed on a config the gateway could not load, before any client points at it.
  try {
    parseConfigText(yamlText, configPath, { resolveServerEnv: false });
  } catch (e) {
    log((e as Error).message);
    process.exitCode = 1;
    return;
  }

  let hook: { file: string; next: Settings } | null = null;
  if (opts.hooks) {
    const file = opts.settingsFile ?? claudeSettingsPath();
    const settings = readSettings(file);
    try {
      if (settings === null) throw new Error("the hook was not installed");
      hook = { file, next: installHook(settings, opts.hookCommand ?? hookCommand(configPath)) };
    } catch (e) {
      log((e as Error).message);
      process.exitCode = 1;
    }
  }

  if (opts.dryRun) {
    log(`dry run: nothing written. Would ${isNew ? "create" : "update"} ${configPath} and change ${writes.length} client config${writes.length === 1 ? "" : "s"}${hook ? `, and add a hook to ${hook.file}` : ""}`);
    return;
  }
  if (readable === 0) return;

  if (writes.length > 0 || isNew) {
    writePrivate(configPath, yamlText);
    writePrivate(connectionsPath(configPath), JSON.stringify(connections, null, 2));
    log(`${isNew ? "created" : "updated"} ${configPath}${isNew ? " with a starter policy" : ""}`);
  }
  for (const w of writes) {
    const saved = backup(w.file);
    writeFileSync(w.file, JSON.stringify(w.next, null, 2));
    log(`updated ${w.file} (backup: ${saved})`);
  }
  if (hook) {
    if (existsSync(hook.file)) backup(hook.file);
    mkdirSync(path.dirname(hook.file), { recursive: true });
    writeFileSync(hook.file, JSON.stringify(hook.next, null, 2));
    log(`added a hook to ${hook.file}: rules that name \`server: ${HOOK_SERVER}\` now apply to Claude Code's own tools`);
  }
  if (writes.length) {
    log(`done: ${total} server${total === 1 ? " now goes" : "s now go"} through nodgate. Restart your client to pick it up.`);
    log("undo at any time with `nodgate disconnect`");
    if (launch.args?.includes("npx")) log("tip: `npm install -g nodgate` then `nodgate connect` again makes the client start faster");
  }
}

export interface DisconnectOptions {
  clients?: ClientKind[];
  file?: string;
  config: string;
  settingsFile?: string;
}

/** Puts the servers back in the client configs and removes the nodgate entry. */
export function runDisconnect(opts: DisconnectOptions): void {
  const configPath = path.resolve(opts.config);
  const found = targets(opts);
  if (found === null) {
    process.exitCode = 1;
    return;
  }
  let yamlServers: Record<string, ServerConfig> = {};
  try {
    yamlServers = parseConfigText(readFileSync(configPath, "utf8"), configPath, { resolveServerEnv: false }).servers;
  } catch {
    // no readable nodgate.yaml: the connect-time record, if any, is still enough
  }
  const connections = readConnections(configPath);
  for (const t of found) {
    const cfg = readClient(t.file);
    if (cfg === null) {
      process.exitCode = 1;
      continue;
    }
    if (cfg.mcpServers?.[ENTRY] === undefined) {
      log(`${t.kind}: not connected`);
      continue;
    }
    const { next, restored } = disconnectClient(cfg, connections[t.file], yamlServers);
    const saved = backup(t.file);
    writeFileSync(t.file, JSON.stringify(next, null, 2));
    delete connections[t.file];
    log(`${t.kind}: disconnected, ${restored.length} server${restored.length === 1 ? "" : "s"} put back${restored.length ? ` (${restored.join(", ")})` : ""} (backup: ${saved})`);
  }
  if (existsSync(connectionsPath(configPath))) writePrivate(connectionsPath(configPath), JSON.stringify(connections, null, 2));

  const settingsFile = opts.settingsFile ?? claudeSettingsPath();
  if (found.some((t) => t.kind === "claude-code") && existsSync(settingsFile)) {
    const settings = readSettings(settingsFile);
    const next = settings === null ? null : removeHook(settings);
    if (settings !== null && next !== null && !isDeepStrictEqual(next, settings)) {
      backup(settingsFile);
      writeFileSync(settingsFile, JSON.stringify(next, null, 2));
      log(`removed the hook from ${settingsFile}`);
    }
  }
  log(`${configPath} and the audit log are left in place`);
}

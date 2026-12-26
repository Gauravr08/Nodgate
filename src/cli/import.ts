import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir, platform } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { stringify } from "yaml";

export interface McpServerEntry {
  command?: string;
  args?: string[];
  env?: Record<string, string>;
  type?: string;
  url?: string;
  headers?: Record<string, string>;
}

export interface ClientConfig {
  mcpServers?: Record<string, McpServerEntry>;
  [k: string]: unknown;
}

export type ClientKind = "claude-desktop" | "claude-code" | "cursor";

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

/**
 * Which of the client's servers warden can front. A local command and a Streamable
 * HTTP url are supported; anything else (the legacy SSE transport, an entry with
 * neither) stays in the client config untouched rather than being silently dropped.
 */
export function partitionServers(client: ClientConfig): {
  migrated: Record<string, object>;
  unsupported: Record<string, McpServerEntry>;
} {
  const migrated: Record<string, object> = {};
  const unsupported: Record<string, McpServerEntry> = {};
  for (const [name, s] of Object.entries(client.mcpServers ?? {})) {
    if (name === "warden") continue;
    if (typeof s.command === "string") {
      migrated[name] = { command: s.command, args: s.args ?? [], env: s.env ?? {} };
    } else if (typeof s.url === "string" && s.type !== "sse") {
      migrated[name] = s.headers ? { url: s.url, headers: s.headers } : { url: s.url };
    } else {
      unsupported[name] = s;
    }
  }
  return { migrated, unsupported };
}

export function buildWardenYaml(client: ClientConfig): string {
  return stringify({
    servers: partitionServers(client).migrated,
    defaults: { action: "approve" },
    policies: [],
    limits: [],
  });
}

/**
 * How a client should launch warden: this very installation, by absolute path.
 * Not `npx warden` — that would download whatever package holds that name on npm.
 */
export function selfLaunch(wardenConfigPath: string): McpServerEntry {
  const cli = fileURLToPath(new URL("./index.js", import.meta.url));
  if (!existsSync(cli)) {
    throw new Error(`cannot find the built CLI at ${cli} — run \`npm run build\` and import from the built warden`);
  }
  return { command: process.execPath, args: [cli, "start", "--config", wardenConfigPath] };
}

export function swapToWarden(
  client: ClientConfig,
  wardenConfigPath: string,
  launch: McpServerEntry = selfLaunch(wardenConfigPath),
): ClientConfig {
  return {
    ...client,
    mcpServers: { warden: launch, ...partitionServers(client).unsupported },
  };
}

export function runImport(opts: {
  client: ClientKind;
  file?: string;
  out: string;
  apply: boolean;
  /** Overrides how the client launches warden (default: this installation). */
  launch?: McpServerEntry;
}): void {
  const clientPath = opts.file ?? defaultClientConfigPath(opts.client);
  if (!existsSync(clientPath)) {
    console.error(`[warden] client config not found: ${clientPath}`);
    process.exitCode = 1;
    return;
  }
  let clientCfg: ClientConfig;
  try {
    clientCfg = JSON.parse(readFileSync(clientPath, "utf8")) as ClientConfig;
  } catch (e) {
    console.error(`[warden] ${clientPath} is not valid JSON: ${(e as Error).message}`);
    process.exitCode = 1;
    return;
  }
  const { migrated, unsupported } = partitionServers(clientCfg);
  writeFileSync(opts.out, buildWardenYaml(clientCfg));
  console.error(`[warden] wrote ${opts.out} (${Object.keys(migrated).length} servers)`);
  for (const [name, s] of Object.entries(migrated)) {
    if ("url" in s && !("headers" in s)) {
      console.error(`[warden] note: ${name} is a remote server with no auth headers — if it needs an OAuth login it will not connect through warden`);
    }
  }
  for (const name of Object.keys(unsupported)) {
    console.error(`[warden] warning: ${name} uses a transport warden cannot front; it stays in the client config and BYPASSES warden`);
  }
  if (opts.apply) {
    const wardenConfigPath = path.resolve(opts.out);
    let launch: McpServerEntry;
    try {
      launch = opts.launch ?? selfLaunch(wardenConfigPath);
    } catch (e) {
      console.error(`[warden] ${(e as Error).message}`);
      process.exitCode = 1;
      return;
    }
    const backup = `${clientPath}.warden-backup-${Date.now()}`;
    copyFileSync(clientPath, backup);
    writeFileSync(clientPath, JSON.stringify(swapToWarden(clientCfg, wardenConfigPath, launch), null, 2));
    console.error(`[warden] swapped ${clientPath} -> warden (backup: ${backup})`);
  } else {
    console.error("[warden] dry run — pass --apply to swap the client config (a timestamped backup is made)");
  }
}

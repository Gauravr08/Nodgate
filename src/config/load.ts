import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { nodgateHome } from "../home.js";
import path from "node:path";
import { parse } from "yaml";
import { NodgateConfigSchema, type NodgateConfig } from "./schema.js";

export class ConfigError extends Error {}

export function expandEnv(s: string): string {
  return s.replace(/\$\{([A-Za-z0-9_]+)\}/g, (_, name: string) => {
    const v = process.env[name];
    if (v === undefined) throw new ConfigError(`Environment variable not set: ${name}`);
    return v;
  });
}

export function expandHome(p: string): string {
  if (p === "~") return homedir();
  if (p.startsWith("~/") || p.startsWith("~\\")) return path.join(homedir(), p.slice(2));
  return p;
}

export interface LoadOptions {
  /**
   * Substitute `${VAR}` in server env/url/headers (default true). Commands that never
   * connect to a server (export, simulate) pass false, so they work in a shell that
   * does not have the servers' tokens set.
   */
  resolveServerEnv?: boolean;
}

export function loadConfig(configPath: string, opts: LoadOptions = {}): NodgateConfig {
  let raw: string;
  try {
    raw = readFileSync(configPath, "utf8");
  } catch (e) {
    throw new ConfigError(`Cannot read config file ${configPath}: ${(e as Error).message}`);
  }
  return parseConfigText(raw, configPath, opts);
}

export function parseConfigText(raw: string, label: string, opts: LoadOptions = {}): NodgateConfig {
  let doc: unknown;
  try {
    doc = parse(raw); // yaml lib errors include line:col
  } catch (e) {
    throw new ConfigError(`YAML error in ${label}: ${(e as Error).message}`);
  }
  const parsed = NodgateConfigSchema.safeParse(doc ?? {});
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new ConfigError(`Invalid config ${label}:\n${issues}`);
  }
  const cfg = parsed.data;
  for (const [name, server] of Object.entries(opts.resolveServerEnv === false ? {} : cfg.servers)) {
    for (const [k, v] of Object.entries(server.env)) server.env[k] = expandEnv(v);
    if (server.url !== undefined) {
      // Checked after expansion so a url can come from the environment.
      server.url = expandEnv(server.url);
      if (!/^https?:\/\//i.test(server.url)) {
        throw new ConfigError(`Invalid config ${label}:\n  servers.${name}.url: must start with http:// or https://`);
      }
    }
    for (const [k, v] of Object.entries(server.headers ?? {})) server.headers![k] = expandEnv(v);
  }
  // The default follows NODGATE_HOME, so a relocated home keeps its audit log with it.
  cfg.audit.db_path = cfg.audit.db_path === "~/.nodgate/audit.db"
    ? path.join(nodgateHome(), "audit.db")
    : expandHome(cfg.audit.db_path);
  return cfg;
}

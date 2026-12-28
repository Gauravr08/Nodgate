import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { Command, Option } from "commander";
import { loadConfig } from "../config/load.js";
import type { NodgateConfig } from "../config/schema.js";
import { AuditStore } from "../audit/store.js";
import { startGateway, stateFilePath } from "./start.js";
import { listDaemons, runBridge, runDaemon, stopDaemons } from "./daemon.js";
import { CLIENT_KINDS, defaultConfigPath, runConnect, runDisconnect, type ClientKind } from "./connect.js";
import { simulate, formatSimulation } from "../simulate.js";
import { VERSION } from "../version.js";
import { formatSuggestions, suggestRules } from "../suggest.js";
import { describeRule } from "../explain.js";
import { insertPolicyRule } from "../policy/writer.js";

/** `--config` when given; else ./nodgate.yaml if there is one; else the file `connect` writes. */
function configPathFor(given: string | undefined): string {
  if (given !== undefined) return path.resolve(given);
  return existsSync("nodgate.yaml") ? path.resolve("nodgate.yaml") : defaultConfigPath();
}

const CONFIG_HELP = "path to nodgate.yaml (default: ./nodgate.yaml, else ~/.nodgate/nodgate.yaml)";

/** Loads a config for a command that only reads the audit log; a bad file is one clear line, not a stack trace. */
function loadForAudit(given: string | undefined): NodgateConfig | null {
  try {
    return loadConfig(configPathFor(given), { resolveServerEnv: false });
  } catch (e) {
    console.error(`[nodgate] ${(e as Error).message}`);
    process.exitCode = 1;
    return null;
  }
}

const program = new Command();
program.name("nodgate").description("Security gateway for MCP tool calls").version(VERSION);

program
  .command("start")
  .description("Start the gateway (stdio MCP server + localhost dashboard)")
  .option("--config <path>", CONFIG_HELP)
  .option("--shared", "share one background gateway with every other client using this config", false)
  .action(async (opts: { config?: string; shared: boolean }) => {
    try {
      if (opts.shared) {
        await runBridge(configPathFor(opts.config), { onExit: (code) => process.exit(code) });
        return;
      }
      let closing = false;
      const shutdown = async () => {
        if (closing) return;
        closing = true;
        await running.close();
        process.exit(0);
      };
      // Exit the process if the agent (our stdio parent) disconnects, instead
      // of orphaning and holding the dashboard port.
      const running = await startGateway(configPathFor(opts.config), undefined, () =>
        void shutdown(),
      );
      process.on("SIGINT", shutdown);
      process.on("SIGTERM", shutdown);
    } catch (e) {
      console.error(`[nodgate] ${(e as Error).message}`);
      process.exit(1);
    }
  });

program
  .command("daemon", { hidden: true })
  .description("Run the shared background gateway (started for you by `start --shared`)")
  .option("--config <path>", CONFIG_HELP)
  .action(async (opts: { config?: string }) => {
    try {
      const daemon = await runDaemon(configPathFor(opts.config), { onExit: () => process.exit(0) });
      if (daemon === null) process.exit(0); // another daemon already serves this config
      process.on("SIGINT", () => void daemon.close());
      process.on("SIGTERM", () => void daemon.close());
    } catch (e) {
      console.error(`[nodgate] ${(e as Error).message}`);
      process.exit(1);
    }
  });

program
  .command("stop")
  .description("Stop the shared background gateway (all of them, or the one for --config)")
  .option("--config <path>", "only the gateway running this nodgate.yaml")
  .action(async (opts: { config?: string }) => {
    const stopped = await stopDaemons(opts.config);
    if (stopped.length === 0) console.error("[nodgate] no shared gateway is running");
    for (const d of stopped) console.error(`[nodgate] stopped the shared gateway for ${d.configPath} (pid ${d.pid})`);
  });

program
  .command("status")
  .description("Show the gateways that are running")
  .action(async () => {
    const lines: string[] = [];
    for (const d of await listDaemons()) {
      lines.push(`shared gateway: pid ${d.pid}, dashboard http://127.0.0.1:${d.port}, config ${d.configPath}`);
    }
    try {
      const state = JSON.parse(readFileSync(stateFilePath(), "utf8")) as { dashboardPort: number };
      const res = await fetch(`http://127.0.0.1:${state.dashboardPort}/api/health`);
      const health = (await res.json()) as { pid: number };
      lines.push(`gateway: pid ${health.pid}, dashboard http://127.0.0.1:${state.dashboardPort}`);
    } catch {
      // no single-client gateway is running
    }
    if (lines.length === 0) {
      console.error("not running");
      process.exitCode = 1;
      return;
    }
    for (const l of lines) console.error(l);
  });

program
  .command("export")
  .description("Export the audit log as JSONL to stdout")
  .option("--config <path>", CONFIG_HELP)
  .action((opts: { config?: string }) => {
    const config = loadForAudit(opts.config);
    if (!config) return;
    const audit = new AuditStore(config.audit.db_path);
    for (const rec of audit.query({ limit: 1_000_000 })) {
      process.stdout.write(JSON.stringify(rec) + "\n");
    }
    audit.close();
  });

program
  .command("simulate")
  .description(
    "Dry-run a proposed nodgate.yaml against your recorded audit history and show " +
      "which past calls would change decision — before you apply it. " +
      "(Rate limits are time-window dependent and are not simulated.)",
  )
  .option("--config <path>", "path to the PROPOSED nodgate.yaml (same default as start)")
  .option("--json", "emit the machine-readable simulation result instead of a report", false)
  .option("--limit <n>", "how many recent audit rows to replay", (v) => parseInt(v, 10), 5000)
  .action((opts: { config?: string; json: boolean; limit: number }) => {
    const config = loadForAudit(opts.config);
    if (!config) return;
    const audit = new AuditStore(config.audit.db_path);
    const records = audit.query({ limit: opts.limit });
    audit.close();
    const result = simulate(config, records);
    if (opts.json) process.stdout.write(JSON.stringify(result, null, 2) + "\n");
    else process.stdout.write(formatSimulation(result) + "\n");
  });

program
  .command("suggest")
  .description("Suggest rules from the answers you keep giving, checked against your history")
  .option("--config <path>", CONFIG_HELP)
  .option("--apply <which>", "add a suggestion to nodgate.yaml: its number, or `all`")
  .option("--json", "emit the suggestions as JSON", false)
  .action((opts: { config?: string; apply?: string; json: boolean }) => {
    const configPath = configPathFor(opts.config);
    const compute = () => {
      const config = loadForAudit(configPath);
      if (!config) return null;
      const audit = new AuditStore(config.audit.db_path);
      const list = suggestRules(config, audit.query({ limit: 5000 }));
      audit.close();
      return list;
    };
    const list = compute();
    if (!list) return;
    if (opts.apply === undefined) {
      process.stdout.write((opts.json ? JSON.stringify(list, null, 2) : formatSuggestions(list)) + "\n");
      return;
    }
    const wanted = opts.apply === "all" ? list : [list[Number(opts.apply) - 1]];
    if (wanted.some((s) => s === undefined)) {
      console.error(`[nodgate] no suggestion numbered ${opts.apply} (there ${list.length === 1 ? "is 1" : `are ${list.length}`})`);
      process.exitCode = 1;
      return;
    }
    // One at a time, re-deriving each position: an insert shifts the rules after it.
    for (const id of wanted.map((s) => s.id)) {
      const s = compute()?.find((x) => x.id === id);
      if (!s) continue;
      insertPolicyRule(configPath, s.rule, s.index ?? undefined);
      console.error(`[nodgate] added rule: ${describeRule(s.rule)}`);
    }
  });

program
  .command("login <server>")
  .description("Sign in to a remote server that uses OAuth; the gateway then connects with the stored login")
  .option("--config <path>", CONFIG_HELP)
  .action(async (server: string, opts: { config?: string }) => {
    const { runLogin } = await import("../oauth.js");
    if (!(await runLogin({ configPath: configPathFor(opts.config), server }))) process.exitCode = 1;
  });

const clientOption = () =>
  new Option("--client <kind...>", "which client(s): claude-code, claude-desktop, cursor (default: every one found)").choices(CLIENT_KINDS);

program
  .command("connect")
  .description("Put every MCP server your clients use behind nodgate, in one step")
  .addOption(clientOption())
  .option("--file <path>", "explicit client config path (needs one --client)")
  .option("--config <path>", "the nodgate.yaml to create or extend", defaultConfigPath())
  .option("--dry-run", "show what would change without writing anything", false)
  .option("--hooks", "also put Claude Code's own tools (Bash, Write, Edit...) under the rules", false)
  .option("--strict", "abort before writing on unsupported transports, unreadable files or scope expansion", false)
  .action(async (opts: { client?: ClientKind[]; file?: string; config: string; dryRun: boolean; hooks: boolean; strict: boolean }) => {
    const text = (): string | null => {
      try {
        return readFileSync(opts.config, "utf8");
      } catch {
        return null;
      }
    };
    const before = text();
    runConnect({ clients: opts.client, file: opts.file, config: opts.config, dryRun: opts.dryRun, hooks: opts.hooks, strict: opts.strict });
    // A gateway that is already running read its servers at startup: stop it, and the
    // next client to start launches one that knows the servers just added.
    if (before !== null && text() !== before && (await stopDaemons(opts.config)).length > 0) {
      console.error("[nodgate] stopped the running gateway so it starts again with the new servers");
    }
  });

// Listed for --help; `nodgate hook` itself is answered in index.ts before this file loads.
program
  .command("hook")
  .description("Judge one Claude Code tool call (reads the PreToolUse hook JSON on stdin)")
  .option("--config <path>", CONFIG_HELP);

program
  .command("disconnect")
  .description("Undo connect: put the servers back in the client configs")
  .addOption(clientOption())
  .option("--file <path>", "explicit client config path (needs one --client)")
  .option("--config <path>", "the nodgate.yaml that connect wrote", defaultConfigPath())
  .action((opts: { client?: ClientKind[]; file?: string; config: string }) =>
    runDisconnect({ clients: opts.client, file: opts.file, config: opts.config }),
  );

await program.parseAsync(process.argv);

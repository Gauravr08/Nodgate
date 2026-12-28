import { describe, it, expect } from "vitest";
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  connectClient, disconnectClient, isSelf, launchEntry, mergeServers, partitionServers,
  READ_ONLY_TOOLS, runConnect, runDisconnect, starterConfigText,
} from "../src/cli/connect.js";
import { loadConfig, parseConfigText } from "../src/config/load.js";
import { decideCall } from "../src/policy/engine.js";
import { VERSION } from "../src/version.js";

// The built CLI does not exist next to the TypeScript sources, so tests name the launch command.
const launch = { command: "node", args: ["/opt/nodgate/dist/cli/index.js", "start", "--config", "/abs/nodgate.yaml"] };

const github = { command: "npx", args: ["-y", "@modelcontextprotocol/server-github"], env: { T: "x" } };
const clientCfg = { theme: "dark", mcpServers: { github, fs: { command: "node", args: ["fs.js"] } } };

const tmp = (tag: string): string => mkdtempSync(path.join(tmpdir(), `nodgate-${tag}-`));

describe("partitionServers", () => {
  it("leaves transports nodgate cannot front out of the migration", () => {
    const { migrated, unsupported } = partitionServers({
      fs: { command: "node", args: ["fs.js"] },
      legacy: { type: "sse", url: "https://old.example.com/sse" },
      broken: {},
    });
    expect(Object.keys(migrated)).toEqual(["fs"]);
    expect(Object.keys(unsupported)).toEqual(["legacy", "broken"]);
  });

  it("migrates a remote HTTP server with its headers", () => {
    const { migrated } = partitionServers({
      hosted: { type: "http", url: "https://mcp.example.com/mcp", headers: { Authorization: "Bearer abc" } },
    });
    expect(migrated.hosted).toEqual({ url: "https://mcp.example.com/mcp", headers: { Authorization: "Bearer abc" } });
  });

  it("never nests nodgate behind itself, whatever the entry is called", () => {
    const { migrated, self } = partitionServers({
      nodgate: { command: "node", args: ["x.js"] },
      gate: { command: "cmd", args: ["/c", "npx", "-y", "nodgate@0.1.0", "start"] },
      real: { command: "node", args: ["real.js"] },
    });
    expect(Object.keys(migrated)).toEqual(["real"]);
    expect(Object.keys(self)).toEqual(["nodgate", "gate"]);
    expect(isSelf("other", { command: "node", args: ["/x/cli.js", "start"] }, "/x/cli.js")).toBe(true);
    // the same file written with the other slash: a gateway must never be nested inside itself
    expect(isSelf("old", { command: "node", args: ["C:/x/dist/cli/index.js", "start"] }, "C:\\x\\dist\\cli\\index.js")).toBe(true);
  });
});

describe("starterConfigText", () => {
  const cfg = parseConfigText(starterConfigText(partitionServers(clientCfg.mcpServers).migrated), "starter");
  const decide = (tool: string, flags: string[] = []) =>
    decideCall(cfg, { server: "s", tool, args: {}, flags }).action;

  it("is a valid config holding the servers", () => {
    expect(Object.keys(cfg.servers)).toEqual(["github", "fs"]);
    expect(cfg.servers.github.env.T).toBe("x");
    expect(cfg.defaults.action).toBe("approve");
  });

  it("lets look-up tools run, asks about the rest, and blocks secrets even on look-ups", () => {
    for (const t of ["get_file", "list-actors", "readFile", "search-docs", "fetch-details"]) expect(decide(t)).toBe("allow");
    for (const t of ["delete_file", "write_file", "call-actor", "getaway", "listen", "run_query"]) expect(decide(t)).toBe("approve");
    expect(decide("search-docs", ["secret:aws-access-key"])).toBe("deny");
    expect(cfg.policies[1].match.tool).toBe(READ_ONLY_TOOLS);
  });
});

describe("mergeServers", () => {
  const base = "# my notes\nservers:\n  fs: { command: node, args: [fs.js], env: {} }\npolicies: []\n";

  it("adds new servers and keeps the file's comments", () => {
    const { text, names } = mergeServers(base, { github }, "cursor");
    expect(text).toContain("# my notes");
    expect(Object.keys(parseConfigText(text, "t").servers)).toEqual(["fs", "github"]);
    expect(names).toEqual({ github: "github" });
  });

  it("writes servers one per block, also into a config that started with none", () => {
    const { text } = mergeServers(starterConfigText({}), { github, api: { url: "https://x.example/mcp" } }, "cursor");
    expect(text).toContain("servers:\n  github:\n    command: npx\n");
    expect(text).toContain("  api:\n    url: https://x.example/mcp\n");
    expect(text).toContain("# Never pass anything that looks like a credential to a tool.");
    expect(Object.keys(parseConfigText(text, "t").servers)).toEqual(["github", "api"]);
  });

  it("leaves an identical server alone and does not rewrite the file", () => {
    const { text } = mergeServers(base, { fs: { command: "node", args: ["fs.js"], env: {} } }, "cursor");
    expect(text).toBe(base);
  });

  it("keeps both when the same name means a different server", () => {
    const { text, names } = mergeServers(base, { fs: { command: "node", args: ["other.js"], env: {} } }, "cursor");
    const servers = parseConfigText(text, "t").servers;
    expect(servers.fs.args).toEqual(["fs.js"]);
    expect(servers["fs-cursor"].args).toEqual(["other.js"]);
    expect(names).toEqual({ fs: "fs-cursor" });
  });
});

describe("launchEntry", () => {
  it("refuses to point a client at a CLI that is not built", () => {
    // next to the .ts sources there is no index.js
    expect(() => launchEntry("/abs/nodgate.yaml")).toThrowError(/npm run build/);
  });

  it("pins the version when run through npx, with the cmd wrapper Windows needs", () => {
    const cliPath = "/home/u/.npm/_npx/ab12/node_modules/nodgate/dist/cli/index.js";
    const tail = ["-y", `nodgate@${VERSION}`, "start", "--shared", "--config", "/abs/nodgate.yaml"];
    expect(launchEntry("/abs/nodgate.yaml", { cliPath, os: "linux" })).toEqual({ command: "npx", args: tail });
    expect(launchEntry("/abs/nodgate.yaml", { cliPath, os: "win32" })).toEqual({ command: "cmd", args: ["/c", "npx", ...tail] });
  });

  it("uses this installation's absolute path otherwise", () => {
    const cliPath = path.resolve("package.json"); // any file that exists
    const e = launchEntry("/abs/nodgate.yaml", { cliPath });
    expect(e).toEqual({ command: process.execPath, args: [cliPath, "start", "--shared", "--config", "/abs/nodgate.yaml"] });
  });
});

describe("connectClient", () => {
  it("replaces the servers with one nodgate entry and keeps the client's other settings", () => {
    const res = connectClient(clientCfg, "cursor", "/work", launch);
    expect(res.next.mcpServers).toEqual({ nodgate: launch });
    expect(res.next.theme).toBe("dark");
    expect(Object.keys(res.migrated)).toEqual(["github", "fs"]);
    expect(clientCfg.mcpServers.github).toBe(github); // input untouched
  });

  it("keeps servers it cannot front in the client config and reports that they bypass it", () => {
    const legacy = { type: "sse", url: "https://old.example.com/sse" };
    const res = connectClient({ mcpServers: { ...clientCfg.mcpServers, legacy } }, "cursor", "/work", launch);
    expect(res.next.mcpServers).toEqual({ nodgate: launch, legacy });
    expect(res.bypassing).toEqual(["legacy"]);
  });

  it("also moves the servers Claude Code scoped to the current project, and only that project", () => {
    const cfg = {
      mcpServers: { global: { command: "g" } },
      projects: {
        "C:/work/app": { mcpServers: { local: { command: "l" } }, history: [1] },
        "C:/work/other": { mcpServers: { elsewhere: { command: "e" } } },
      },
    };
    const res = connectClient(cfg, "claude-code", "C:/work/app", launch);
    expect(Object.keys(res.migrated)).toEqual(["global", "local"]);
    expect(res.next.projects!["C:/work/app"]).toEqual({ mcpServers: {}, history: [1] });
    expect(res.next.projects!["C:/work/other"]).toEqual(cfg.projects["C:/work/other"]);
    expect(res.moved.map((m) => [m.scope, m.name])).toEqual([["user", "global"], ["C:/work/app", "local"]]);
    // another client's config has no project scopes to look at
    expect(Object.keys(connectClient(cfg, "cursor", "C:/work/app", launch).migrated)).toEqual(["global"]);
  });
});

describe("disconnectClient", () => {
  it("puts each server back in the scope it came from", () => {
    const cfg = {
      mcpServers: { global: { command: "g" } },
      projects: { "C:/work/app": { mcpServers: { local: { command: "l" } } } },
    };
    const connected = connectClient(cfg, "claude-code", "C:/work/app", launch);
    const { next, restored } = disconnectClient(connected.next, connected.moved, {});
    expect(next).toEqual(cfg);
    expect(restored).toEqual(["global", "local"]);
  });

  it("without a record, restores what nodgate.yaml lists", () => {
    const servers = parseConfigText("servers:\n  a: { command: node, args: [a.js] }\n  b: { url: 'https://x.example/mcp' }\n", "t").servers;
    const { next } = disconnectClient({ mcpServers: { nodgate: launch, kept: { command: "k" } } }, undefined, servers);
    expect(next.mcpServers).toEqual({
      kept: { command: "k" },
      a: { command: "node", args: ["a.js"], env: {} },
      b: { type: "http", url: "https://x.example/mcp" },
    });
  });
});

describe("runConnect / runDisconnect", () => {
  function setup(tag: string) {
    const dir = tmp(tag);
    const clientPath = path.join(dir, "mcp.json");
    writeFileSync(clientPath, JSON.stringify(clientCfg));
    const config = path.join(dir, "home", "nodgate.yaml");
    return { dir, clientPath, config, opts: { clients: ["cursor" as const], file: clientPath, config, launch } };
  }

  it("creates the config with a starter policy, backs up, and swaps the client config", () => {
    const { dir, clientPath, config, opts } = setup("c1");
    runConnect({ ...opts, dryRun: false });
    const cfg = loadConfig(config);
    expect(Object.keys(cfg.servers)).toEqual(["github", "fs"]);
    expect(cfg.policies).toHaveLength(2);
    expect(JSON.parse(readFileSync(clientPath, "utf8")).mcpServers).toEqual({ nodgate: launch });
    expect(readdirSync(dir).some((f) => f.includes(".nodgate-backup-"))).toBe(true);
  });

  it("strict mode refuses partial coverage even when already connected", () => {
    const { clientPath, config, opts } = setup("strict");
    const before = JSON.stringify({ mcpServers: { nodgate: launch, legacy: { type: "sse", url: "https://example.org" } } });
    writeFileSync(clientPath, before);
    const prev = process.exitCode;
    try {
      runConnect({ ...opts, strict: true, dryRun: false });
      expect(process.exitCode).toBe(1);
      expect(readFileSync(clientPath, "utf8")).toBe(before);
      expect(existsSync(config)).toBe(false);
    } finally {
      process.exitCode = prev;
    }
  });

  it("changes nothing on a dry run", () => {
    const { dir, clientPath, config, opts } = setup("c2");
    runConnect({ ...opts, dryRun: true });
    expect(existsSync(config)).toBe(false);
    expect(JSON.parse(readFileSync(clientPath, "utf8"))).toEqual(clientCfg);
    expect(readdirSync(dir)).toEqual(["mcp.json"]);
  });

  it("is safe to run twice, and picks up a server added in between", () => {
    const { clientPath, config, opts } = setup("c3");
    runConnect({ ...opts, dryRun: false });
    const once = readFileSync(config, "utf8");
    runConnect({ ...opts, dryRun: false });
    expect(readFileSync(config, "utf8")).toBe(once);

    const now = JSON.parse(readFileSync(clientPath, "utf8"));
    now.mcpServers.extra = { command: "node", args: ["extra.js"] };
    writeFileSync(clientPath, JSON.stringify(now));
    runConnect({ ...opts, dryRun: false });
    expect(Object.keys(loadConfig(config).servers)).toEqual(["github", "fs", "extra"]);
    expect(JSON.parse(readFileSync(clientPath, "utf8")).mcpServers).toEqual({ nodgate: launch });
  });

  it("disconnect restores the client config exactly", () => {
    const { clientPath, config, opts } = setup("c4");
    runConnect({ ...opts, dryRun: false });
    runDisconnect({ clients: ["cursor"], file: clientPath, config });
    expect(JSON.parse(readFileSync(clientPath, "utf8"))).toEqual({
      theme: "dark",
      mcpServers: { github, fs: { command: "node", args: ["fs.js"] } },
    });
    expect(existsSync(config)).toBe(true); // policy and history are kept
  });

  it("reports malformed client JSON instead of throwing, and writes nothing", () => {
    const { dir, clientPath, config, opts } = setup("c5");
    writeFileSync(clientPath, "{ not json");
    const prev = process.exitCode;
    try {
      expect(() => runConnect({ ...opts, dryRun: false })).not.toThrow();
      expect(process.exitCode).toBe(1);
      expect(readdirSync(dir)).toEqual(["mcp.json"]);
      expect(existsSync(config)).toBe(false);
    } finally {
      process.exitCode = prev;
    }
  });
});

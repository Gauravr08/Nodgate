import { describe, it, expect } from "vitest";
import { mkdtempSync, writeFileSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { buildNodgateYaml, partitionServers, selfLaunch, swapToNodgate, runImport } from "../src/cli/import.js";
import { loadConfig } from "../src/config/load.js";

// The built CLI does not exist next to the TypeScript sources, so tests name the launch command.
const launch = { command: "node", args: ["/opt/nodgate/dist/cli/index.js", "start", "--config", "/abs/nodgate.yaml"] };

const clientCfg = {
  theme: "dark",
  mcpServers: {
    github: { command: "npx", args: ["-y", "@modelcontextprotocol/server-github"], env: { T: "x" } },
    fs: { command: "node", args: ["fs.js"] },
  },
};

describe("buildNodgateYaml", () => {
  it("converts mcpServers and sets safe defaults", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "nodgate-i-"));
    const out = path.join(dir, "nodgate.yaml");
    writeFileSync(out, buildNodgateYaml(clientCfg));
    const cfg = loadConfig(out);
    expect(Object.keys(cfg.servers)).toEqual(["github", "fs"]);
    expect(cfg.servers.github.env.T).toBe("x");
    expect(cfg.servers.fs.args).toEqual(["fs.js"]);
    expect(cfg.defaults.action).toBe("approve");
  });

  it("skips an entry literally named nodgate (idempotent re-import)", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "nodgate-i3-"));
    const out = path.join(dir, "nodgate.yaml");
    const already = { mcpServers: {
      nodgate: { command: "npx", args: ["-y", "nodgate", "start", "--config", "/x/nodgate.yaml"] },
      github: { command: "npx", args: ["-y", "@modelcontextprotocol/server-github"] },
    }};
    writeFileSync(out, buildNodgateYaml(already));
    const cfg = loadConfig(out);
    expect(cfg.servers.nodgate).toBeUndefined();     // nodgate NOT nested inside itself
    expect(cfg.servers.github).toBeDefined();        // real servers still migrated
  });

  it("migrates a remote HTTP server with its headers", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "nodgate-i4-"));
    const out = path.join(dir, "nodgate.yaml");
    writeFileSync(out, buildNodgateYaml({ mcpServers: {
      hosted: { type: "http", url: "https://mcp.example.com/mcp", headers: { Authorization: "Bearer abc" } },
    }}));
    const cfg = loadConfig(out);
    expect(cfg.servers.hosted.url).toBe("https://mcp.example.com/mcp");
    expect(cfg.servers.hosted.headers).toEqual({ Authorization: "Bearer abc" });
    expect(cfg.servers.hosted.command).toBeUndefined();
  });
});

describe("partitionServers", () => {
  it("leaves transports nodgate cannot front out of the migration", () => {
    const { migrated, unsupported } = partitionServers({ mcpServers: {
      fs: { command: "node", args: ["fs.js"] },
      legacy: { type: "sse", url: "https://old.example.com/sse" },
      broken: {},
    }});
    expect(Object.keys(migrated)).toEqual(["fs"]);
    expect(Object.keys(unsupported)).toEqual(["legacy", "broken"]);
  });
});

describe("selfLaunch", () => {
  it("refuses to point a client at a CLI that is not built", () => {
    // next to the .ts sources there is no index.js
    expect(() => selfLaunch("/abs/nodgate.yaml")).toThrowError(/npm run build/);
  });
});

describe("swapToNodgate", () => {
  it("replaces mcpServers with single nodgate entry, keeps other keys", () => {
    const swapped = swapToNodgate(clientCfg, "/abs/nodgate.yaml", launch);
    expect(Object.keys(swapped.mcpServers!)).toEqual(["nodgate"]);
    expect(swapped.mcpServers!.nodgate).toEqual(launch);
    expect(JSON.stringify(swapped)).not.toContain("npx"); // never resolve nodgate by package name
    expect((swapped as Record<string, unknown>).theme).toBe("dark");
  });

  it("keeps servers it cannot front in the client config instead of dropping them", () => {
    const legacy = { type: "sse", url: "https://old.example.com/sse" };
    const swapped = swapToNodgate({ mcpServers: { ...clientCfg.mcpServers, legacy } }, "/abs/nodgate.yaml", launch);
    expect(Object.keys(swapped.mcpServers!)).toEqual(["nodgate", "legacy"]);
    expect(swapped.mcpServers!.legacy).toEqual(legacy);
  });
});

describe("runImport --apply", () => {
  it("writes yaml, backs up, swaps client config", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "nodgate-i2-"));
    const clientPath = path.join(dir, "claude_desktop_config.json");
    writeFileSync(clientPath, JSON.stringify(clientCfg));
    const out = path.join(dir, "nodgate.yaml");
    runImport({ client: "claude-desktop", file: clientPath, out, apply: true, launch });
    expect(loadConfig(out).servers.github).toBeDefined();
    const swapped = JSON.parse(readFileSync(clientPath, "utf8"));
    expect(Object.keys(swapped.mcpServers)).toEqual(["nodgate"]);
    expect(readdirSync(dir).some((f) => f.includes(".nodgate-backup-"))).toBe(true);
  });

  it("reports malformed client JSON instead of throwing, and writes nothing", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "nodgate-i5-"));
    const clientPath = path.join(dir, "claude_desktop_config.json");
    writeFileSync(clientPath, "{ not json");
    const out = path.join(dir, "nodgate.yaml");
    const prev = process.exitCode;
    try {
      expect(() => runImport({ client: "claude-desktop", file: clientPath, out, apply: true, launch })).not.toThrow();
      expect(process.exitCode).toBe(1);
      expect(readdirSync(dir)).toEqual(["claude_desktop_config.json"]);
    } finally {
      process.exitCode = prev;
    }
  });
});

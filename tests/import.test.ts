import { describe, it, expect } from "vitest";
import { mkdtempSync, writeFileSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { buildWardenYaml, partitionServers, selfLaunch, swapToWarden, runImport } from "../src/cli/import.js";
import { loadConfig } from "../src/config/load.js";

// The built CLI does not exist next to the TypeScript sources, so tests name the launch command.
const launch = { command: "node", args: ["/opt/warden/dist/cli/index.js", "start", "--config", "/abs/warden.yaml"] };

const clientCfg = {
  theme: "dark",
  mcpServers: {
    github: { command: "npx", args: ["-y", "@modelcontextprotocol/server-github"], env: { T: "x" } },
    fs: { command: "node", args: ["fs.js"] },
  },
};

describe("buildWardenYaml", () => {
  it("converts mcpServers and sets safe defaults", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "warden-i-"));
    const out = path.join(dir, "warden.yaml");
    writeFileSync(out, buildWardenYaml(clientCfg));
    const cfg = loadConfig(out);
    expect(Object.keys(cfg.servers)).toEqual(["github", "fs"]);
    expect(cfg.servers.github.env.T).toBe("x");
    expect(cfg.servers.fs.args).toEqual(["fs.js"]);
    expect(cfg.defaults.action).toBe("approve");
  });

  it("skips an entry literally named warden (idempotent re-import)", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "warden-i3-"));
    const out = path.join(dir, "warden.yaml");
    const already = { mcpServers: {
      warden: { command: "npx", args: ["-y", "warden", "start", "--config", "/x/warden.yaml"] },
      github: { command: "npx", args: ["-y", "@modelcontextprotocol/server-github"] },
    }};
    writeFileSync(out, buildWardenYaml(already));
    const cfg = loadConfig(out);
    expect(cfg.servers.warden).toBeUndefined();     // warden NOT nested inside itself
    expect(cfg.servers.github).toBeDefined();        // real servers still migrated
  });

  it("migrates a remote HTTP server with its headers", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "warden-i4-"));
    const out = path.join(dir, "warden.yaml");
    writeFileSync(out, buildWardenYaml({ mcpServers: {
      hosted: { type: "http", url: "https://mcp.example.com/mcp", headers: { Authorization: "Bearer abc" } },
    }}));
    const cfg = loadConfig(out);
    expect(cfg.servers.hosted.url).toBe("https://mcp.example.com/mcp");
    expect(cfg.servers.hosted.headers).toEqual({ Authorization: "Bearer abc" });
    expect(cfg.servers.hosted.command).toBeUndefined();
  });
});

describe("partitionServers", () => {
  it("leaves transports warden cannot front out of the migration", () => {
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
    expect(() => selfLaunch("/abs/warden.yaml")).toThrowError(/npm run build/);
  });
});

describe("swapToWarden", () => {
  it("replaces mcpServers with single warden entry, keeps other keys", () => {
    const swapped = swapToWarden(clientCfg, "/abs/warden.yaml", launch);
    expect(Object.keys(swapped.mcpServers!)).toEqual(["warden"]);
    expect(swapped.mcpServers!.warden).toEqual(launch);
    expect(JSON.stringify(swapped)).not.toContain("npx"); // never resolve warden by package name
    expect((swapped as Record<string, unknown>).theme).toBe("dark");
  });

  it("keeps servers it cannot front in the client config instead of dropping them", () => {
    const legacy = { type: "sse", url: "https://old.example.com/sse" };
    const swapped = swapToWarden({ mcpServers: { ...clientCfg.mcpServers, legacy } }, "/abs/warden.yaml", launch);
    expect(Object.keys(swapped.mcpServers!)).toEqual(["warden", "legacy"]);
    expect(swapped.mcpServers!.legacy).toEqual(legacy);
  });
});

describe("runImport --apply", () => {
  it("writes yaml, backs up, swaps client config", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "warden-i2-"));
    const clientPath = path.join(dir, "claude_desktop_config.json");
    writeFileSync(clientPath, JSON.stringify(clientCfg));
    const out = path.join(dir, "warden.yaml");
    runImport({ client: "claude-desktop", file: clientPath, out, apply: true, launch });
    expect(loadConfig(out).servers.github).toBeDefined();
    const swapped = JSON.parse(readFileSync(clientPath, "utf8"));
    expect(Object.keys(swapped.mcpServers)).toEqual(["warden"]);
    expect(readdirSync(dir).some((f) => f.includes(".warden-backup-"))).toBe(true);
  });

  it("reports malformed client JSON instead of throwing, and writes nothing", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "warden-i5-"));
    const clientPath = path.join(dir, "claude_desktop_config.json");
    writeFileSync(clientPath, "{ not json");
    const out = path.join(dir, "warden.yaml");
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

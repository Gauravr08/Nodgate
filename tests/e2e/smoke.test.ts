import { describe, it, expect } from "vitest";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

describe.skipIf(!process.env.E2E)("e2e smoke", () => {
  it("real gateway process: list, allow, deny, export", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "nodgate-e2e-"));
    const fixture = path.resolve("tests/fixtures/echo-server.mjs").replace(/\\/g, "/");
    const dbPath = path.join(dir, "audit.db").replace(/\\/g, "/");
    const configPath = path.join(dir, "nodgate.yaml");
    writeFileSync(configPath, `
servers:
  echo:
    command: ${JSON.stringify(process.execPath)}
    args: [${JSON.stringify(fixture)}]
defaults: { action: deny }
policies:
  - match: { server: echo, tool: echo }
    action: allow
dashboard: { port: 0 }
audit: { db_path: ${JSON.stringify(dbPath)} }
`);

    const transport = new StdioClientTransport({
      env: { ...(process.env as Record<string, string>), NODGATE_HOME: dir },
      command: process.execPath,
      args: [path.resolve("dist/cli/index.js"), "start", "--config", configPath],
    });
    const client = new Client({ name: "e2e", version: "0" }, { capabilities: {} });
    await client.connect(transport);

    const tools = await client.listTools();
    expect(tools.tools.map((t) => t.name)).toEqual(
      expect.arrayContaining(["echo", "danger", "crash"]),
    );

    const ok = await client.callTool({ name: "echo", arguments: { message: "e2e says hi" } });
    expect(JSON.stringify(ok)).toContain("e2e says hi");

    const blocked = await client.callTool({ name: "danger", arguments: { target: "prod" } });
    expect(JSON.stringify(blocked)).toContain("Blocked by nodgate");

    await client.close();

    const jsonl = execFileSync(
      process.execPath,
      [path.resolve("dist/cli/index.js"), "export", "--config", configPath],
      { encoding: "utf8" },
    );
    const rows = jsonl.trim().split("\n").map((l) => JSON.parse(l));
    expect(rows).toHaveLength(2);
    expect(rows.map((r) => r.decision).sort()).toEqual(["allow", "deny"]);
  }, 60000);

  it("shared mode: two clients start one background gateway, which exits when both have gone", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "nodgate-e2e-sh-"));
    const fixture = path.resolve("tests/fixtures/echo-server.mjs").replace(/\\/g, "/");
    const dbPath = path.join(dir, "audit.db").replace(/\\/g, "/");
    const configPath = path.join(dir, "nodgate.yaml");
    writeFileSync(configPath, `
servers:
  echo:
    command: ${JSON.stringify(process.execPath)}
    args: [${JSON.stringify(fixture)}]
defaults: { action: deny }
policies:
  - match: { server: echo, tool: echo }
    action: allow
dashboard: { port: 0 }
audit: { db_path: ${JSON.stringify(dbPath)} }
`);
    const env = { ...(process.env as Record<string, string>), NODGATE_HOME: path.join(dir, "home") };
    const cli = path.resolve("dist/cli/index.js");
    const join = async (name: string) => {
      const client = new Client({ name, version: "0" }, { capabilities: {} });
      await client.connect(new StdioClientTransport({
        command: process.execPath, args: [cli, "start", "--shared", "--config", configPath], env,
      }));
      return client;
    };
    const statusText = (): string => {
      const r = spawnSync(process.execPath, [cli, "status"], { env, encoding: "utf8" });
      return r.stderr;
    };

    const [a, b] = await Promise.all([join("a"), join("b")]); // started together: only one daemon may win
    for (const c of [a, b]) {
      const ok = await c.callTool({ name: "echo", arguments: { message: "shared hello" } });
      expect(JSON.stringify(ok)).toContain("shared hello");
    }
    const running = statusText().trim().split("\n");
    expect(running).toHaveLength(1);
    expect(running[0]).toMatch(/^shared gateway: pid \d+, dashboard http:\/\/127\.0\.0\.1:\d+, config /);
    const pid = Number(/pid (\d+)/.exec(running[0])![1]);
    expect(pid).not.toBe(process.pid);

    await a.close();
    await b.close();

    // the daemon keeps going for 30 s in case a client is only restarting, then exits
    const gone = (): boolean => {
      try { process.kill(pid, 0); return false; } catch { return true; }
    };
    const deadline = Date.now() + 50_000;
    while (!gone() && Date.now() < deadline) await new Promise((r) => setTimeout(r, 500));
    expect(gone()).toBe(true);
    expect(statusText()).toContain("not running");

    const jsonl = execFileSync(process.execPath, [cli, "export", "--config", configPath], { encoding: "utf8" });
    expect(jsonl.trim().split("\n")).toHaveLength(2); // one audit log for both clients
  }, 120000);
});

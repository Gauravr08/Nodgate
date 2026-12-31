import { describe, it, expect, vi } from "vitest";
import { mkdtempSync, renameSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { startGateway, watchPolicies } from "../src/cli/start.js";
import { AuditStore } from "../src/audit/store.js";
import { loadConfig } from "../src/config/load.js";

const fixture = path.resolve("tests/fixtures/echo-server.mjs").replace(/\\/g, "/");

function writeConfig(dir: string, dbPath: string): string {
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
  return configPath;
}

describe("startGateway integration", () => {
  it("serves the full stack: list, allow, deny, audit", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "nodgate-s-"));
    const dbPath = path.join(dir, "audit.db").replace(/\\/g, "/");
    const configPath = writeConfig(dir, dbPath);

    const prevStateEnv = process.env.NODGATE_STATE_FILE;
    process.env.NODGATE_STATE_FILE = path.join(dir, "state.json");
    try {
      const [clientT, serverT] = InMemoryTransport.createLinkedPair();
      const running = await startGateway(configPath, serverT);
      const client = new Client({ name: "t", version: "0" }, { capabilities: {} });
      await client.connect(clientT);

      const tools = await client.listTools();
      expect(tools.tools.map((t) => t.name)).toContain("echo");

      const ok = await client.callTool({ name: "echo", arguments: { message: "through the stack" } });
      expect(JSON.stringify(ok)).toContain("through the stack");

      const blocked = await client.callTool({ name: "danger", arguments: { target: "x" } });
      expect(JSON.stringify(blocked)).toContain("Blocked by nodgate");

      await client.close();
      await running.close();

      const audit = new AuditStore(dbPath);
      expect(audit.query()).toHaveLength(2);
      audit.close();
    } finally {
      if (prevStateEnv === undefined) delete process.env.NODGATE_STATE_FILE;
      else process.env.NODGATE_STATE_FILE = prevStateEnv;
    }
  }, 30000);

  it("applying a policy via the dashboard API hot-reloads the live config", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "nodgate-a-"));
    const dbPath = path.join(dir, "audit.db").replace(/\\/g, "/");
    const configPath = writeConfig(dir, dbPath);

    const prevStateEnv = process.env.NODGATE_STATE_FILE;
    process.env.NODGATE_STATE_FILE = path.join(dir, "state.json");
    try {
      const [clientT, serverT] = InMemoryTransport.createLinkedPair();
      const running = await startGateway(configPath, serverT);
      const client = new Client({ name: "t", version: "0" }, { capabilities: {} });
      await client.connect(clientT);
      const base = `http://127.0.0.1:${running.dashboardPort}`;

      const ok = await client.callTool({ name: "echo", arguments: { message: "before" } });
      expect(JSON.stringify(ok)).toContain("before");

      const { yaml, hash } = await (await fetch(`${base}/api/policy`)).json();
      const res = await fetch(`${base}/api/policy/apply`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ yaml: yaml.replace("action: allow", "action: deny"), hash }),
      });
      expect(res.status).toBe(200);

      await vi.waitFor(
        async () => {
          const r = await client.callTool({ name: "echo", arguments: { message: "after" } });
          expect(JSON.stringify(r)).toContain("Blocked by nodgate");
        },
        { timeout: 5000, interval: 100 },
      );

      await client.close();
      await running.close();
    } finally {
      if (prevStateEnv === undefined) delete process.env.NODGATE_STATE_FILE;
      else process.env.NODGATE_STATE_FILE = prevStateEnv;
    }
  }, 30000);

  it("tears itself down when the agent disconnects (no orphan)", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "nodgate-d-"));
    const dbPath = path.join(dir, "audit.db").replace(/\\/g, "/");
    const configPath = writeConfig(dir, dbPath);

    const prevStateEnv = process.env.NODGATE_STATE_FILE;
    process.env.NODGATE_STATE_FILE = path.join(dir, "state.json");
    try {
      const [clientT, serverT] = InMemoryTransport.createLinkedPair();
      let frontendClosed = false;
      const running = await startGateway(configPath, serverT, () => {
        frontendClosed = true;
      });
      const client = new Client({ name: "t", version: "0" }, { capabilities: {} });
      await client.connect(clientT);

      // dashboard is up before disconnect
      const health = await fetch(`http://127.0.0.1:${running.dashboardPort}/api/health`);
      expect((await health.json()).ok).toBe(true);

      // agent disconnects → nodgate should tear itself down and fire the exit hook
      await client.close();
      await vi.waitFor(() => expect(frontendClosed).toBe(true), { timeout: 5000, interval: 50 });

      // dashboard port is now closed (auto-teardown ran); calling close() again is a no-op
      await expect(
        fetch(`http://127.0.0.1:${running.dashboardPort}/api/health`),
      ).rejects.toThrow();
      await running.close(); // idempotent
    } finally {
      if (prevStateEnv === undefined) delete process.env.NODGATE_STATE_FILE;
      else process.env.NODGATE_STATE_FILE = prevStateEnv;
    }
  }, 30000);
});

describe("tool-definition guard, full stack", () => {
  it("block mode hides a poisoned tool from the agent until it is trusted in the dashboard", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "nodgate-p-"));
    const dbPath = path.join(dir, "audit.db").replace(/\\/g, "/");
    const poisoned = path.resolve("tests/fixtures/poisoned-server.mjs").replace(/\\/g, "/");
    const configPath = path.join(dir, "nodgate.yaml");
    writeFileSync(configPath, `
servers:
  math:
    command: ${JSON.stringify(process.execPath)}
    args: [${JSON.stringify(poisoned)}]
defaults: { action: allow }
scanner: { tool_definitions: block }
dashboard: { port: 0 }
audit: { db_path: ${JSON.stringify(dbPath)} }
`);

    const prevStateEnv = process.env.NODGATE_STATE_FILE;
    process.env.NODGATE_STATE_FILE = path.join(dir, "state.json");
    try {
      const [clientT, serverT] = InMemoryTransport.createLinkedPair();
      const running = await startGateway(configPath, serverT);
      const client = new Client({ name: "t", version: "0" }, { capabilities: {} });
      await client.connect(clientT);
      const base = `http://127.0.0.1:${running.dashboardPort}`;
      const names = async () => (await client.listTools()).tools.map((t) => t.name).sort();

      // the agent never receives the poisoned description
      expect(await names()).toEqual(["sub"]);
      const alerts = await (await fetch(`${base}/api/tools/alerts`)).json();
      expect(alerts).toMatchObject([{ server: "math", tool: "add", kind: "suspicious", blocked: true }]);
      expect(alerts[0].flags).toEqual(expect.arrayContaining(["tool:hidden-instruction", "tool:sensitive-file"]));

      const res = await fetch(`${base}/api/tools/trust`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ server: "math", tool: "add" }),
      });
      expect(res.status).toBe(200);
      expect(await names()).toEqual(["add", "sub"]);
      const sum = await client.callTool({ name: "add", arguments: { a: 2, b: 3 } });
      expect(JSON.stringify(sum)).toContain('"5"');

      await client.close();
      await running.close();
    } finally {
      if (prevStateEnv === undefined) delete process.env.NODGATE_STATE_FILE;
      else process.env.NODGATE_STATE_FILE = prevStateEnv;
    }
  }, 30000);
});

describe("watchPolicies", () => {
  it("reloads valid changes and keeps last-good on invalid", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "nodgate-w-"));
    const configPath = path.join(dir, "nodgate.yaml");
    writeFileSync(configPath, "policies: []\n");
    const live = loadConfig(configPath);
    const warnings: string[] = [];
    const stop = watchPolicies(configPath, live, (m) => warnings.push(m));

    writeFileSync(configPath, `policies:\n  - match: { tool: "x" }\n    action: deny\n`);
    await vi.waitFor(() => expect(live.policies).toHaveLength(1), { timeout: 5000, interval: 100 });

    writeFileSync(configPath, "policies:\n  - action: not-an-action\n");
    await vi.waitFor(() => expect(warnings.length).toBeGreaterThan(0), { timeout: 5000, interval: 100 });
    expect(live.policies).toHaveLength(1); // last-good kept

    const replacement = path.join(dir, "replacement.yaml");
    writeFileSync(replacement, "policies: []\n");
    renameSync(replacement, configPath);
    await vi.waitFor(() => expect(live.policies).toHaveLength(0), { timeout: 5000 });
    stop();
  }, 15000);
});

describe("startGateway with a server that has resources and prompts", () => {
  it("passes them through, audits them, and holds a planted resource for approval", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "nodgate-l-"));
    const dbPath = path.join(dir, "audit.db").replace(/\\/g, "/");
    const library = path.resolve("tests/fixtures/library-server.mjs").replace(/\\/g, "/");
    const configPath = path.join(dir, "nodgate.yaml");
    writeFileSync(configPath, `
servers:
  library:
    command: ${JSON.stringify(process.execPath)}
    args: [${JSON.stringify(library)}]
defaults: { action: deny }
approval_timeout_ms: 200
dashboard: { port: 0 }
audit: { db_path: ${JSON.stringify(dbPath)} }
`);
    const prevStateEnv = process.env.NODGATE_STATE_FILE;
    process.env.NODGATE_STATE_FILE = path.join(dir, "state.json");
    try {
      const [clientT, serverT] = InMemoryTransport.createLinkedPair();
      const running = await startGateway(configPath, serverT);
      const client = new Client({ name: "t", version: "0" }, { capabilities: {} });
      await client.connect(clientT);

      // the default is deny, yet a read goes through: nobody is asked about user-driven reads
      expect((await client.listResources()).resources.map((r) => r.name)).toEqual(["catalog", "planted"]);
      expect((await client.readResource({ uri: "library://catalog" })).contents[0].text).toBe("Dune\nEmma");
      expect((await client.readResource({ uri: "library://book/Emma" })).contents[0].text).toBe("The full text of Emma");
      const prompt = await client.getPrompt({ name: "recommend", arguments: { genre: "gothic" } });
      expect(JSON.stringify(prompt.messages)).toContain("Recommend a gothic book");
      // ...while the tool on the same server is still under the default
      expect(JSON.stringify(await client.callTool({ name: "count", arguments: {} }))).toContain("Blocked by nodgate");

      // the planted resource is held, and withheld when nobody approves it
      await expect(client.readResource({ uri: "library://planted" })).rejects.toThrow(/nobody approved it in time/);

      await client.close();
      await running.close();

      const audit = new AuditStore(dbPath);
      const rows = audit.query().reverse().map((r) => `${r.tool} ${r.decision}`);
      expect(rows).toEqual([
        "resources/read allow", "resources/read allow", "prompts/get allow", "count deny", "resources/read deny",
      ]);
      audit.close();
    } finally {
      if (prevStateEnv === undefined) delete process.env.NODGATE_STATE_FILE;
      else process.env.NODGATE_STATE_FILE = prevStateEnv;
    }
  }, 30000);
});

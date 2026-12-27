import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { ToolListChangedNotificationSchema } from "@modelcontextprotocol/sdk/types.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { DownstreamManager } from "../src/downstream/manager.js";
import { loadConfig } from "../src/config/load.js";
import { oauthStorePath, runLogin } from "../src/oauth.js";
import { runBridge, runDaemon } from "../src/cli/daemon.js";

// A small OAuth authorization server and an MCP server that requires its tokens,
// in one process. nodgate's side is the real thing: the SDK's discovery, client
// registration, PKCE, code exchange and refresh all run against it.
interface Fixture {
  url: string;
  registered: number;
  authorizations: number;
  refreshes: number;
  expireAccessTokens(): void;
  revokeEverything(): void;
  close(): Promise<void>;
}

async function body(req: http.IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

async function startFixture(): Promise<Fixture> {
  const access = new Set<string>();
  const refresh = new Set<string>();
  const codes = new Map<string, string>(); // code -> PKCE challenge
  let n = 0;
  const fx = { registered: 0, authorizations: 0, refreshes: 0 } as Fixture;

  const server = http.createServer(async (req, res) => {
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const u = new URL(req.url ?? "/", base);
    const json = (status: number, v: unknown, headers: Record<string, string> = {}) => {
      res.writeHead(status, { "content-type": "application/json", ...headers });
      res.end(JSON.stringify(v));
    };
    const issue = () => {
      n++;
      access.add(`at-${n}`);
      refresh.add(`rt-${n}`);
      return { access_token: `at-${n}`, token_type: "Bearer", expires_in: 3600, refresh_token: `rt-${n}` };
    };

    if (u.pathname.startsWith("/.well-known/oauth-protected-resource")) {
      return json(200, { resource: `${base}/mcp`, authorization_servers: [base] });
    }
    if (u.pathname === "/.well-known/oauth-authorization-server") {
      return json(200, {
        issuer: base, authorization_endpoint: `${base}/authorize`, token_endpoint: `${base}/token`,
        registration_endpoint: `${base}/register`, response_types_supported: ["code"],
        grant_types_supported: ["authorization_code", "refresh_token"],
        code_challenge_methods_supported: ["S256"], token_endpoint_auth_methods_supported: ["none"],
      });
    }
    if (req.method === "POST" && u.pathname === "/register") {
      fx.registered++;
      return json(201, { ...JSON.parse(await body(req)), client_id: `client-${fx.registered}` });
    }
    if (u.pathname === "/authorize") {
      fx.authorizations++;
      const code = `code-${fx.authorizations}`;
      codes.set(code, u.searchParams.get("code_challenge") ?? "");
      const back = new URL(u.searchParams.get("redirect_uri")!);
      back.searchParams.set("code", code);
      back.searchParams.set("state", u.searchParams.get("state") ?? "");
      res.writeHead(302, { location: back.href }).end();
      return;
    }
    if (req.method === "POST" && u.pathname === "/token") {
      const form = new URLSearchParams(await body(req));
      if (form.get("grant_type") === "authorization_code") {
        const challenge = codes.get(form.get("code") ?? "");
        const proved = createHash("sha256").update(form.get("code_verifier") ?? "").digest("base64url");
        if (challenge === undefined || challenge !== proved) return json(400, { error: "invalid_grant" });
        codes.delete(form.get("code")!);
        return json(200, issue());
      }
      if (form.get("grant_type") === "refresh_token" && refresh.delete(form.get("refresh_token") ?? "")) {
        fx.refreshes++;
        return json(200, issue());
      }
      return json(400, { error: "invalid_grant" });
    }
    if (u.pathname === "/mcp") {
      const token = (req.headers.authorization ?? "").replace(/^Bearer /, "");
      if (!access.has(token)) {
        return json(401, { error: "invalid_token" }, {
          "www-authenticate": `Bearer resource_metadata="${base}/.well-known/oauth-protected-resource"`,
        });
      }
      const mcp = new McpServer({ name: "protected", version: "0.0.1" });
      mcp.tool("whoami", "Say who is calling", {}, async () => ({ content: [{ type: "text", text: `token ${token}` }] }));
      const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
      res.on("close", () => { void transport.close(); void mcp.close(); });
      await mcp.connect(transport);
      await transport.handleRequest(req, res);
      return;
    }
    json(404, { error: "not found" });
  });

  await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
  fx.url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/mcp`;
  fx.expireAccessTokens = () => access.clear();
  fx.revokeEverything = () => { access.clear(); refresh.clear(); };
  fx.close = () => new Promise((r) => { server.closeAllConnections(); server.close(() => r()); });
  return fx;
}

/** Plays the user's browser: visits the sign-in page and follows it back to nodgate. */
async function browser(url: string): Promise<void> {
  const page = await fetch(url, { redirect: "manual" });
  await fetch(page.headers.get("location")!);
}

let fx: Fixture;
let dir: string;
let configPath: string;
let prevHome: string | undefined;
const said: string[] = [];
const log = (m: string) => { said.push(m); };

beforeEach(async () => {
  fx = await startFixture();
  dir = mkdtempSync(path.join(tmpdir(), "nodgate-oa-"));
  configPath = path.join(dir, "nodgate.yaml");
  writeFileSync(configPath, `servers:\n  api: { url: "${fx.url}" }\n  local: { command: node, args: [x.js] }\n`);
  prevHome = process.env.NODGATE_HOME;
  process.env.NODGATE_HOME = path.join(dir, "home");
  said.length = 0;
});

afterEach(async () => {
  await fx.close();
  if (prevHome === undefined) delete process.env.NODGATE_HOME;
  else process.env.NODGATE_HOME = prevHome;
});

const login = (over: Partial<Parameters<typeof runLogin>[0]> = {}) =>
  runLogin({ configPath, server: "api", open: browser, port: 0, log, ...over });
const servers = () => ({ api: loadConfig(configPath).servers.api });
const whoami = async (mgr: DownstreamManager) => JSON.stringify(await mgr.callTool("api", "whoami", {}));

describe("nodgate login", () => {
  it("signs in through the browser and stores the tokens for the gateway to use", async () => {
    expect(await login()).toBe(true);
    expect(said.join("\n")).toContain("api: signed in");
    const stored = JSON.parse(readFileSync(oauthStorePath(fx.url), "utf8"));
    expect(stored.tokens).toMatchObject({ access_token: "at-1", refresh_token: "rt-1" });
    expect(stored.client.client_id).toBe("client-1");
    expect(stored.verifier).toBeTruthy();

    const mgr = new DownstreamManager(servers());
    await mgr.start();
    expect(mgr.state("api")).toBe("running");
    expect(await whoami(mgr)).toContain("token at-1");
    await mgr.stop();
  }, 30000);

  it("does nothing the second time, while the login is still good", async () => {
    await login();
    said.length = 0;
    expect(await login({ open: () => { throw new Error("no browser should open"); } })).toBe(true);
    expect(said).toEqual(["api: already signed in"]);
    expect(fx.authorizations).toBe(1);
  }, 30000);

  it("rejects a reply that does not belong to this login", async () => {
    const forged = async (url: string) => {
      const back = new URL(new URL(url).searchParams.get("redirect_uri")!);
      back.searchParams.set("code", "stolen");
      back.searchParams.set("state", "not-ours");
      expect((await fetch(back)).status).toBe(400);
    };
    expect(await login({ open: forged })).toBe(false);
    expect(said.join("\n")).toContain("sign-in failed: the reply did not match this login");
    expect(JSON.parse(readFileSync(oauthStorePath(fx.url), "utf8")).tokens).toBeUndefined();
  }, 30000);

  it("gives up when nobody finishes signing in", async () => {
    expect(await login({ open: () => {}, timeoutMs: 100 })).toBe(false);
    expect(said.join("\n")).toContain("nobody finished signing in in time");
  }, 30000);

  it("explains itself for a server it cannot log in to", async () => {
    expect(await login({ server: "nope" })).toBe(false);
    expect(said[0]).toContain("no server named nope");
    expect(said[0]).toContain("it has: api, local");
    expect(await login({ server: "local" })).toBe(false);
    expect(said[1]).toContain("is a local command, not a remote server");
  });
});

describe("gateway connection to an OAuth server", () => {
  it("without a login, the server is degraded and the log says how to log in", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const mgr = new DownstreamManager(servers());
    await mgr.start();
    expect(mgr.state("api")).toBe("degraded");
    expect(err.mock.calls.map((c) => String(c[0])).join("\n")).toContain("run `nodgate login api`");
    err.mockRestore();
    expect(existsSync(oauthStorePath(fx.url))).toBe(false); // a failed connection stores nothing
    await mgr.stop();
  }, 30000);

  it("refreshes an expired access token by itself", async () => {
    await login();
    fx.expireAccessTokens();
    const mgr = new DownstreamManager(servers());
    await mgr.start();
    expect(mgr.state("api")).toBe("running");
    expect(await whoami(mgr)).toContain("token at-2");
    expect(fx.refreshes).toBe(1);
    expect(fx.authorizations).toBe(1); // no second trip to the browser
    expect(JSON.parse(readFileSync(oauthStorePath(fx.url), "utf8")).tokens.access_token).toBe("at-2");
    await mgr.stop();
  }, 30000);

  it("never opens a browser: when the login cannot be refreshed it asks for a new one", async () => {
    await login();
    fx.revokeEverything();
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const mgr = new DownstreamManager(servers());
    await mgr.start();
    expect(mgr.state("api")).toBe("degraded");
    const logged = err.mock.calls.map((c) => String(c[0])).join("\n");
    err.mockRestore();
    expect(logged).toContain("login needed: run `nodgate login api`");
    expect(fx.authorizations).toBe(1);
    await mgr.stop();

    // and logging in again fixes it
    expect(await login()).toBe(true);
    const again = new DownstreamManager(servers());
    await again.start();
    expect(again.state("api")).toBe("running");
    await again.stop();
  }, 30000);

  it("connects by itself once someone logs in", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const mgr = new DownstreamManager(servers());
    await mgr.start();
    expect(mgr.problem("api")).toBe("login");
    await login();
    await vi.waitFor(() => expect(mgr.state("api")).toBe("running"), { timeout: 5000 });
    expect(mgr.problem("api")).toBeUndefined();
    expect(await whoami(mgr)).toContain("token at-1");
    await mgr.stop();
    err.mockRestore();
  }, 30000);

  it("tries a login once, not over and over, when the server still refuses it", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const mgr = new DownstreamManager(servers());
    await mgr.start();
    await login();
    fx.revokeEverything(); // the login on file is already worthless
    await new Promise((r) => setTimeout(r, 3500));
    expect(mgr.state("api")).toBe("degraded");
    const failures = err.mock.calls.filter((c) => String(c[0]).includes("failed to start api"));
    expect(failures).toHaveLength(2); // at startup, and once with the new login
    await mgr.stop();
    err.mockRestore();
  }, 30000);

  it("an open client is told to log in, then gets the tools without reconnecting", async () => {
    writeFileSync(configPath, `servers:\n  api: { url: "${fx.url}" }\ndashboard: { port: 0 }\naudit: { db_path: ${JSON.stringify(path.join(dir, "a.db"))} }\n`);
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const daemon = (await runDaemon(configPath, { idleMs: 60_000 }))!;
    const [mine, theirs] = InMemoryTransport.createLinkedPair();
    await runBridge(configPath, { stdio: theirs, launch: () => { throw new Error("a daemon is already running"); } });
    const client = new Client({ name: "t", version: "0" }, { capabilities: {} });
    let changed = 0;
    client.setNotificationHandler(ToolListChangedNotificationSchema, () => { changed++; });
    try {
      await client.connect(mine);
      const before = (await client.listTools()).tools;
      expect(before.map((t) => t.name)).toEqual(["api_not_connected"]);
      expect(before[0].description).toContain("nodgate login api");

      await login();
      await vi.waitFor(() => expect(changed).toBeGreaterThan(0), { timeout: 5000 });
      expect((await client.listTools()).tools.map((t) => t.name)).toEqual(["whoami"]);
    } finally {
      await client.close();
      await daemon.close();
      err.mockRestore();
    }
  }, 30000);
});

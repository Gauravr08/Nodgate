import { describe, it, expect, vi } from "vitest";
import path from "node:path";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";
import { DownstreamManager } from "../src/downstream/manager.js";

const fixture = path.resolve("tests/fixtures/echo-server.mjs");
const servers = { echo: { command: process.execPath, args: [fixture], env: {} } };

describe("DownstreamManager", () => {
  it("starts, lists tools, calls tools, stops", async () => {
    const mgr = new DownstreamManager(servers);
    await mgr.start();
    expect(mgr.state("echo")).toBe("running");
    const tools = await mgr.listTools("echo");
    expect(tools.map((t) => t.name)).toEqual(expect.arrayContaining(["echo", "danger", "crash"]));
    const res = await mgr.callTool("echo", "echo", { message: "hi there" });
    expect(JSON.stringify(res)).toContain("hi there");
    await mgr.stop();
    expect(mgr.state("echo")).toBe("stopped");
  });

  it("restarts after crash and serves calls again", async () => {
    const mgr = new DownstreamManager(servers);
    await mgr.start();
    await mgr.callTool("echo", "crash", {}).catch(() => {});
    await vi.waitFor(() => expect(mgr.state("echo")).toBe("running"), { timeout: 10000, interval: 100 });
    const res = await mgr.callTool("echo", "echo", { message: "back" });
    expect(JSON.stringify(res)).toContain("back");
    await mgr.stop();
  }, 20000);

  it("marks unstartable server degraded without failing start()", async () => {
    const mgr = new DownstreamManager({ bad: { command: process.execPath, args: ["no-such-file.mjs"], env: {} } });
    await mgr.start();
    await vi.waitFor(() => expect(mgr.state("bad")).toBe("degraded"), { timeout: 10000, interval: 100 });
    expect(mgr.problem("bad")).toBe("failed");
    await mgr.stop();
  }, 15000);

  it("gives up on a call that outlives the server's timeout_ms", async () => {
    const mgr = new DownstreamManager({ echo: { ...servers.echo, timeout_ms: 100 } });
    await mgr.start();
    await expect(mgr.callTool("echo", "slow", { ms: 2000 })).rejects.toThrow(/timed out/i);
    await mgr.stop();
  });

  it("waits longer than the SDK's own default when no timeout is set", async () => {
    const mgr = new DownstreamManager(servers);
    await mgr.start();
    const res = await mgr.callTool("echo", "slow", { ms: 300 });
    expect(JSON.stringify(res)).toContain("slept 300");
    await mgr.stop();
  });

  it("does not restart a server if stop() is called during backoff", async () => {
    const mgr = new DownstreamManager(servers);
    await mgr.start();
    await mgr.callTool("echo", "crash", {}).catch(() => {});
    // Wait until handleExit has passed its initial `stopping` check and is
    // inside the backoff wait (state === "starting" for the restart attempt).
    // Calling stop() immediately after the crash call is not reliable timing:
    // stop()'s own client.close() tends to close the transport before the
    // child's self-triggered crash-exit reaches handleExit's first guard,
    // so the bug never gets exercised. Waiting for "starting" guarantees
    // we are inside the backoff window when stop() is called.
    await vi.waitFor(() => expect(mgr.state("echo")).toBe("starting"), { timeout: 5000, interval: 2 });
    // stop() while the crash backoff timer is pending
    await mgr.stop();
    // give any errant restart time to (incorrectly) fire
    await new Promise((r) => setTimeout(r, 1500));
    expect(mgr.state("echo")).toBe("stopped");
  }, 20000);
});

// A real Streamable HTTP MCP server (stateless: one transport per request) that
// requires a bearer token, standing in for a hosted server such as mcp.example.com.
function startRemote(token: string): Promise<{ url: string; close: () => Promise<void> }> {
  const server = http.createServer(async (req, res) => {
    if (req.headers.authorization !== `Bearer ${token}`) {
      res.writeHead(401).end();
      return;
    }
    if (req.method !== "POST") {
      res.writeHead(405).end();
      return;
    }
    const mcp = new McpServer({ name: "remote", version: "0.0.1" });
    mcp.tool("ping", "Reply with pong", { msg: z.string() }, async ({ msg }) => ({
      content: [{ type: "text", text: `pong ${msg}` }],
    }));
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on("close", () => {
      void transport.close();
      void mcp.close();
    });
    await mcp.connect(transport);
    await transport.handleRequest(req, res);
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as AddressInfo;
      resolve({
        url: `http://127.0.0.1:${port}/mcp`,
        close: () => new Promise((r) => {
          server.closeAllConnections();
          server.close(() => r());
        }),
      });
    });
  });
}

describe("DownstreamManager resources and prompts", () => {
  const library = { command: process.execPath, args: [path.resolve("tests/fixtures/library-server.mjs")], env: {} };

  it("reports what a server offers, and lists, reads and fetches from it", async () => {
    const mgr = new DownstreamManager({ ...servers, library });
    await mgr.start();
    try {
      expect(mgr.offers("library", "resources")).toBe(true);
      expect(mgr.offers("library", "prompts")).toBe(true);
      expect(mgr.offers("echo", "resources")).toBe(false); // a tools-only server
      expect(mgr.offers("echo", "prompts")).toBe(false);

      expect((await mgr.listResources("library")).map((r) => r.uri)).toEqual(["library://catalog", "library://planted"]);
      expect((await mgr.listResourceTemplates("library")).map((t) => t.uriTemplate)).toEqual(["library://book/{title}"]);
      expect((await mgr.readResource("library", "library://book/Dune")).contents[0].text).toBe("The full text of Dune");
      expect((await mgr.listPrompts("library")).map((p) => p.name)).toEqual(["recommend"]);
      const prompt = await mgr.getPrompt("library", "recommend", { genre: "sci-fi" });
      expect(JSON.stringify(prompt.messages)).toContain("Recommend a sci-fi book");
    } finally {
      await mgr.stop();
    }
    expect(mgr.offers("library", "resources")).toBe(false); // nothing is offered once stopped
  });
});

describe("DownstreamManager over HTTP", () => {
  it("lists and calls tools on a remote server, sending the configured headers", async () => {
    const remote = await startRemote("t0k");
    const mgr = new DownstreamManager({
      remote: { args: [], env: {}, url: remote.url, headers: { Authorization: "Bearer t0k" } },
    });
    await mgr.start();
    expect(mgr.state("remote")).toBe("running");
    expect((await mgr.listTools("remote")).map((t) => t.name)).toEqual(["ping"]);
    const res = await mgr.callTool("remote", "ping", { msg: "hi" });
    expect(JSON.stringify(res)).toContain("pong hi");
    await mgr.stop();
    await remote.close();
  });

  it("marks a remote server degraded when its credentials are rejected", async () => {
    const remote = await startRemote("t0k");
    const mgr = new DownstreamManager({
      remote: { args: [], env: {}, url: remote.url, headers: { Authorization: "Bearer wrong" } },
    });
    await mgr.start();
    expect(mgr.state("remote")).toBe("degraded");
    await mgr.stop();
    await remote.close();
  });
});

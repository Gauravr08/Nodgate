import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { appendFileSync } from "node:fs";

function record(tool) {
  if (process.argv[2]) appendFileSync(process.argv[2], tool + "\n");
}

const server = new McpServer({ name: "echo", version: "0.0.1" });

server.tool("echo", "Echo a message back", { message: z.string() }, async ({ message }) => {
  record("echo");
  return { content: [{ type: "text", text: message }] };
});

server.tool("danger", "Pretend-dangerous tool", { target: z.string() }, async ({ target }) => {
  record("danger");
  return { content: [{ type: "text", text: `boom ${target}` }] };
});

server.tool("crash", "Exit the process shortly after replying", {}, async () => {
  setTimeout(() => process.exit(1), 10);
  return { content: [{ type: "text", text: "bye" }] };
});

server.tool("slow", "Reply after a delay", { ms: z.number() }, async ({ ms }) => {
  record("slow");
  await new Promise((r) => setTimeout(r, ms));
  return { content: [{ type: "text", text: `slept ${ms}` }] };
});

await server.connect(new StdioServerTransport());

import { EventEmitter } from "node:events";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import {
  PromptListChangedNotificationSchema,
  ResourceListChangedNotificationSchema,
  ToolListChangedNotificationSchema,
  type CallToolResult,
  type GetPromptResult,
  type Prompt,
  type ReadResourceResult,
  type Resource,
  type ResourceTemplate,
  type Tool,
} from "@modelcontextprotocol/sdk/types.js";
import type { ServerConfig } from "../config/schema.js";
import { VERSION } from "../version.js";
import { UnauthorizedError } from "@modelcontextprotocol/sdk/client/auth.js";
import { FileOAuthProvider, hasLogin, oauthStorePath } from "../oauth.js";

export type ServerState = "starting" | "running" | "degraded" | "stopped";

const MAX_RESTARTS = 3;
const MAX_PAGES = 50;

// The MCP SDK gives up on a request after 60 s. Real tools (scrapers, builds, long
// queries) run longer, so nodgate waits 10 minutes unless a server sets `timeout_ms`.
export const DEFAULT_TOOL_TIMEOUT_MS = 600_000;

function makeTransport(name: string, cfg: ServerConfig): Transport {
  if (cfg.url !== undefined) {
    // A server the user has logged in to (or marked as OAuth) connects with the stored
    // tokens, refreshed as needed. The gateway never opens a browser: when the tokens
    // cannot be refreshed, the connection fails with a pointer to `nodgate login`.
    const oauth = cfg.oauth !== undefined || hasLogin(cfg.url);
    return new StreamableHTTPClientTransport(new URL(cfg.url), {
      requestInit: { headers: cfg.headers ?? {} },
      authProvider: oauth
        ? new FileOAuthProvider(oauthStorePath(cfg.url), { clientId: cfg.oauth?.client_id, scope: cfg.oauth?.scope, serverName: name })
        : undefined,
    });
  }
  return new StdioClientTransport({
    command: cfg.command!,
    args: cfg.args,
    env: { ...(process.env as Record<string, string>), ...cfg.env },
  });
}

/** A remote server that turned us away most likely wants a login: say how, once. */
function loginHint(name: string, cfg: ServerConfig, e: Error): string {
  if (cfg.url === undefined || /nodgate login/.test(e.message)) return "";
  const refused = e instanceof UnauthorizedError || (e as { code?: unknown }).code === 401 || /\b401\b|unauthorized/i.test(e.message);
  return refused && cfg.headers?.Authorization === undefined ? `. If it needs a login, run \`nodgate login ${name}\`` : "";
}

export class DownstreamManager extends EventEmitter {
  private clients = new Map<string, Client>();
  private states = new Map<string, ServerState>();
  private restartCounts = new Map<string, number>();
  private stopping = false;

  constructor(private servers: Record<string, ServerConfig>) {
    super();
  }

  serverNames(): string[] {
    return Object.keys(this.servers);
  }

  state(name: string): ServerState {
    return this.states.get(name) ?? "stopped";
  }

  async start(): Promise<void> {
    this.stopping = false;
    await Promise.all(
      this.serverNames().map(async (name) => {
        this.restartCounts.set(name, 0);
        try {
          await this.startOne(name);
        } catch (e) {
          console.error(`[nodgate] failed to start ${name}: ${(e as Error).message}${loginHint(name, this.servers[name], e as Error)}`);
          this.setState(name, "degraded");
        }
      }),
    );
  }

  async stop(): Promise<void> {
    this.stopping = true;
    await Promise.all([...this.clients.values()].map((c) => c.close().catch(() => {})));
    this.clients.clear();
    for (const n of this.serverNames()) this.setState(n, "stopped");
  }

  async listTools(name: string): Promise<Tool[]> {
    const client = this.clients.get(name);
    if (!client || this.state(name) !== "running") return [];
    return (await client.listTools()).tools;
  }

  async callTool(name: string, tool: string, args: Record<string, unknown>): Promise<CallToolResult> {
    const client = this.clients.get(name);
    if (!client || this.state(name) !== "running") {
      throw new Error(`downstream server "${name}" is ${this.state(name)}`);
    }
    const timeout = this.servers[name].timeout_ms ?? DEFAULT_TOOL_TIMEOUT_MS;
    return (await client.callTool({ name: tool, arguments: args }, undefined, { timeout })) as CallToolResult;
  }

  /** Whether a running server declared the capability; tools are assumed, these two are optional. */
  offers(name: string, what: "resources" | "prompts"): boolean {
    return this.state(name) === "running" && this.clients.get(name)?.getServerCapabilities()?.[what] !== undefined;
  }

  // Lists are returned whole: the gateway merges several servers, so it cannot hand a
  // downstream cursor to the client. MAX_PAGES bounds a server that never stops paging.
  private async pages<T>(name: string, fetch: (c: Client, cursor?: string) => Promise<{ items: T[]; next?: string }>): Promise<T[]> {
    const client = this.clients.get(name);
    if (!client || this.state(name) !== "running") return [];
    const out: T[] = [];
    let cursor: string | undefined;
    for (let i = 0; i < MAX_PAGES; i++) {
      const page = await fetch(client, cursor);
      out.push(...page.items);
      if (!page.next) break;
      cursor = page.next;
    }
    return out;
  }

  listResources(name: string): Promise<Resource[]> {
    return this.pages(name, async (c, cursor) => {
      const r = await c.listResources({ cursor });
      return { items: r.resources, next: r.nextCursor };
    });
  }

  listResourceTemplates(name: string): Promise<ResourceTemplate[]> {
    return this.pages(name, async (c, cursor) => {
      const r = await c.listResourceTemplates({ cursor });
      return { items: r.resourceTemplates, next: r.nextCursor };
    });
  }

  listPrompts(name: string): Promise<Prompt[]> {
    return this.pages(name, async (c, cursor) => {
      const r = await c.listPrompts({ cursor });
      return { items: r.prompts, next: r.nextCursor };
    });
  }

  private running(name: string): Client {
    const client = this.clients.get(name);
    if (!client || this.state(name) !== "running") {
      throw new Error(`downstream server "${name}" is ${this.state(name)}`);
    }
    return client;
  }

  async readResource(name: string, uri: string): Promise<ReadResourceResult> {
    const timeout = this.servers[name].timeout_ms ?? DEFAULT_TOOL_TIMEOUT_MS;
    return this.running(name).readResource({ uri }, { timeout });
  }

  async getPrompt(name: string, prompt: string, args?: Record<string, string>): Promise<GetPromptResult> {
    const timeout = this.servers[name].timeout_ms ?? DEFAULT_TOOL_TIMEOUT_MS;
    return this.running(name).getPrompt({ name: prompt, arguments: args }, { timeout });
  }

  private setState(name: string, state: ServerState): void {
    this.states.set(name, state);
    this.emit("stateChanged", { server: name, state });
  }

  private async startOne(name: string): Promise<void> {
    const cfg = this.servers[name];
    this.setState(name, "starting");
    const transport = makeTransport(name, cfg);
    const client = new Client({ name: "nodgate", version: VERSION }, { capabilities: {} });
    await client.connect(transport);
    client.onclose = () => {
      void this.handleExit(name);
    };
    client.setNotificationHandler(ToolListChangedNotificationSchema, () => {
      this.emit("toolsChanged", name);
    });
    client.setNotificationHandler(ResourceListChangedNotificationSchema, () => {
      this.emit("resourcesChanged", name);
    });
    client.setNotificationHandler(PromptListChangedNotificationSchema, () => {
      this.emit("promptsChanged", name);
    });
    this.clients.set(name, client);
    this.setState(name, "running");
    this.emit("toolsChanged", name);
  }

  private async handleExit(name: string): Promise<void> {
    if (this.stopping) return;
    this.clients.delete(name);
    const count = (this.restartCounts.get(name) ?? 0) + 1;
    this.restartCounts.set(name, count);
    if (count > MAX_RESTARTS) {
      this.setState(name, "degraded");
      console.error(`[nodgate] ${name} degraded after ${MAX_RESTARTS} restarts`);
      return;
    }
    this.setState(name, "starting");
    await new Promise((r) => setTimeout(r, 250 * 2 ** (count - 1)));
    if (this.stopping) return;
    try {
      await this.startOne(name);
    } catch (e) {
      console.error(`[nodgate] restart of ${name} failed: ${(e as Error).message}`);
      this.setState(name, "degraded");
    }
  }
}

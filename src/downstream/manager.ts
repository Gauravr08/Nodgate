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
import { FileOAuthProvider, hasLogin, oauthStorePath, storedAccessToken } from "../oauth.js";

export type ServerState = "starting" | "running" | "degraded" | "stopped";

/** Why a server is degraded: it wants a login, or it could not be started or kept running. */
export type ServerProblem = "login" | "failed";

const MAX_RESTARTS = 3;
const MAX_PAGES = 50;
const LOGIN_CHECK_MS = 1_000;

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

/** A remote server that turned us away most likely wants a login, unless it was given a token by hand. */
function wantsLogin(cfg: ServerConfig, e: Error): boolean {
  if (cfg.url === undefined || cfg.headers?.Authorization !== undefined) return false;
  return (
    e instanceof UnauthorizedError ||
    (e as { code?: unknown }).code === 401 ||
    /\b401\b|unauthorized|nodgate login/i.test(e.message)
  );
}

/** Says how to log in, once: an error raised by our own OAuth provider already does. */
function loginHint(name: string, cfg: ServerConfig, e: Error): string {
  return wantsLogin(cfg, e) && !/nodgate login/.test(e.message) ? `. If it needs a login, run \`nodgate login ${name}\`` : "";
}

export class DownstreamManager extends EventEmitter {
  private clients = new Map<string, Client>();
  private states = new Map<string, ServerState>();
  private restartCounts = new Map<string, number>();
  private problems = new Map<string, ServerProblem>();
  /** The access token each degraded remote server last failed with, so only a new login is tried. */
  private failedWith = new Map<string, string | undefined>();
  private loginTimer: NodeJS.Timeout | undefined;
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

  /** Why a server is not available; undefined unless it is degraded. */
  problem(name: string): ServerProblem | undefined {
    return this.state(name) === "degraded" ? (this.problems.get(name) ?? "failed") : undefined;
  }

  async start(): Promise<void> {
    this.stopping = false;
    await Promise.all(
      this.serverNames().map(async (name) => {
        this.restartCounts.set(name, 0);
        try {
          await this.startOne(name);
        } catch (e) {
          this.startFailed(name, e as Error);
        }
      }),
    );
  }

  async stop(): Promise<void> {
    this.stopping = true;
    clearInterval(this.loginTimer);
    this.loginTimer = undefined;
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

  private startFailed(name: string, e: Error): void {
    console.error(`[nodgate] failed to start ${name}: ${e.message}${loginHint(name, this.servers[name], e)}`);
    this.degrade(name, wantsLogin(this.servers[name], e) ? "login" : "failed");
  }

  /** Gives up on a server for now. Its tools are withdrawn, and a remote one is watched for a login. */
  private degrade(name: string, problem: ServerProblem): void {
    if (this.stopping) return;
    this.problems.set(name, problem);
    this.setState(name, "degraded");
    this.emit("toolsChanged", name);
    const url = this.servers[name].url;
    if (url === undefined) return;
    this.failedWith.set(name, storedAccessToken(url));
    this.loginTimer ??= setInterval(() => this.checkLogins(), LOGIN_CHECK_MS).unref();
  }

  /**
   * `nodgate login` runs in another process and only leaves a file behind. Picking it
   * up here means a login takes effect without restarting the gateway or the client.
   * A server is retried only when its token differs from the one it failed with: a
   * failed attempt can refresh the token itself, and must not trigger the next one.
   */
  private checkLogins(): void {
    const waiting = this.serverNames().filter((n) => this.servers[n].url !== undefined && this.state(n) === "degraded");
    for (const name of waiting) {
      const token = storedAccessToken(this.servers[name].url!);
      if (token === undefined || token === this.failedWith.get(name)) continue;
      this.restartCounts.set(name, 0);
      this.startOne(name).then(
        () => { if (this.state(name) === "running") console.error(`[nodgate] ${name} connected with the new login`); },
        (e: Error) => this.startFailed(name, e),
      );
    }
  }

  private async startOne(name: string): Promise<void> {
    const cfg = this.servers[name];
    this.setState(name, "starting");
    const transport = makeTransport(name, cfg);
    const client = new Client({ name: "nodgate", version: VERSION }, { capabilities: {} });
    await client.connect(transport);
    if (this.stopping) {
      await client.close().catch(() => {}); // stop() ran meanwhile and did not know about this one
      return;
    }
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
      console.error(`[nodgate] ${name} degraded after ${MAX_RESTARTS} restarts`);
      this.degrade(name, "failed");
      return;
    }
    this.setState(name, "starting");
    await new Promise((r) => setTimeout(r, 250 * 2 ** (count - 1)));
    if (this.stopping) return;
    try {
      await this.startOne(name);
    } catch (e) {
      this.startFailed(name, e as Error);
    }
  }
}

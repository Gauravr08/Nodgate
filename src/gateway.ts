import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import {
  CallToolRequestSchema,
  ElicitResultSchema,
  ErrorCode,
  GetPromptRequestSchema,
  ListPromptsRequestSchema,
  ListResourcesRequestSchema,
  ListResourceTemplatesRequestSchema,
  ListToolsRequestSchema,
  McpError,
  ReadResourceRequestSchema,
  type CallToolResult,
  type GetPromptResult,
  type Prompt,
  type ReadResourceResult,
  type Resource,
  type ResourceTemplate,
  type ServerCapabilities,
  type Tool,
} from "@modelcontextprotocol/sdk/types.js";
import type { Action, NodgateConfig, PolicyRule } from "./config/schema.js";
import { expandHome } from "./config/load.js";
import { decideCall, decideResult, type Decision } from "./policy/engine.js";
import { globMatch } from "./policy/matcher.js";
import { insertPolicyRule } from "./policy/writer.js";
import { scanArgs, scanResult } from "./scanner/index.js";
import type { AuditStore } from "./audit/store.js";
import type { ApprovalAction, ApprovalManager, ApprovalOutcome, PendingApproval } from "./approval/manager.js";
import type { ToolRegistry } from "./registry.js";
import type { ToolGuard } from "./toolguard.js";
import { blockMessage, explainAsk } from "./explain.js";
import { VERSION } from "./version.js";

type ListEvent = "toolsChanged" | "resourcesChanged" | "promptsChanged";

export interface GatewayDownstream {
  serverNames(): string[];
  state(name: string): string;
  /** Why a server is unavailable; a downstream without this gives the agent no notice of it. */
  problem?(name: string): "login" | "failed" | undefined;
  listTools(name: string): Promise<Tool[]>;
  callTool(name: string, tool: string, args: Record<string, unknown>): Promise<CallToolResult>;
  on(event: ListEvent, fn: (server: string) => void): unknown;
  // Resources and prompts are optional: a downstream without these exposes tools only.
  offers?(name: string, what: "resources" | "prompts"): boolean;
  listResources?(name: string): Promise<Resource[]>;
  listResourceTemplates?(name: string): Promise<ResourceTemplate[]>;
  readResource?(name: string, uri: string): Promise<ReadResourceResult>;
  listPrompts?(name: string): Promise<Prompt[]>;
  getPrompt?(name: string, prompt: string, args?: Record<string, string>): Promise<GetPromptResult>;
}

export interface GatewayDeps {
  config: NodgateConfig;
  configPath: string;
  downstream: GatewayDownstream;
  registry: ToolRegistry;
  approvals: ApprovalManager;
  audit: AuditStore;
  /** Vets tool definitions before the agent sees them; without it every tool is exposed as-is. */
  toolGuard?: ToolGuard;
  /** Where the dashboard is, once it is up: block messages point the user there. */
  dashboardUrl?: () => string | undefined;
}

/**
 * The names a resource read and a prompt fetch go by in policy rules, limits and the
 * audit log, e.g. `{ server: github, tool: "resources/read" }`. Their arguments are
 * `{ uri }` and `{ name, arguments }`.
 */
export const RESOURCE_READ = "resources/read";
export const PROMPT_GET = "prompts/get";

function errResult(text: string): CallToolResult {
  return { content: [{ type: "text", text }], isError: true };
}

function byteSize(v: unknown): number {
  return Buffer.byteLength(JSON.stringify(v) ?? "");
}

interface RecordInput {
  server: string; tool: string; args: Record<string, unknown>;
  decision: string; ruleIndex: number | null; rule: PolicyRule | null; reason: string | null;
  policyDecision: string | null; flags: string[]; forwarded: boolean; approvalActor: string | null; approvalMs: number | null;
  startTs: number; resultBytes: number | null; error: string | null;
}

/** One guarded operation: a tool call, a resource read or a prompt fetch. */
interface Op<R> {
  server: string;
  tool: string;
  args: Record<string, unknown>;
  /** Used instead of `defaults.action` when no rule matches. */
  fallback?: Action;
  forward(): Promise<R>;
}

type Outcome<R> = { result: R } | { blocked: string } | { failed: string };

/**
 * The client behind one request, as far as asking it a question goes. `ask` is the
 * request handler's own `sendRequest`, which ties the question to the request being
 * served: over HTTP it then travels on that request's open response stream instead
 * of a separate event stream the client may not have opened yet.
 */
interface Caller {
  canAsk(): boolean;
  ask: Server["request"];
}

// The answers offered inside the client. Plain strings, not titled options: every
// protocol version that has elicitation can show a plain enum.
const ANSWERS: Record<string, ApprovalAction> = {
  "Allow once": "approve",
  "Deny": "deny",
  "Always allow": "always_allow",
  "Always deny": "always_deny",
};

const ASK_SCHEMA = {
  type: "object" as const,
  properties: { decision: { type: "string" as const, title: "Decision", enum: Object.keys(ANSWERS) } },
  required: ["decision"],
};

const ARGS_SHOWN = 600;

function askMessage(p: Pick<PendingApproval, "server" | "tool" | "args" | "phase" | "why">): string {
  const target = `${p.server} \u203a ${p.tool}`;
  if (p.phase === "result") return `nodgate: ${target} has run and its reply looks suspicious.\n${p.why ?? ""}`;
  const args = JSON.stringify(p.args) ?? "";
  const shown = args.length > ARGS_SHOWN ? `${args.slice(0, ARGS_SHOWN)}\u2026` : args;
  return `nodgate: the agent wants to call ${target}.\n${p.why ?? ""}\nArguments: ${shown}`;
}

/**
 * What the agent is told about a server that is set up but not connected. Without it
 * the server's tools are just absent, and the agent guesses at the reason. Only our
 * own words: the server's error text is untrusted and stays in the log.
 */
function notConnected(name: string, problem: "login" | "failed"): Tool {
  const why = problem === "login"
    ? `it needs a login. Ask the user to run \`nodgate login ${name}\` in a terminal; its tools then appear here by themselves.`
    : "it could not be started. Ask the user to look in nodgate's log for the reason (~/.nodgate/daemon.log for a shared gateway), fix it, run `nodgate stop` and reconnect.";
  return {
    // The name carries the message too: some clients show the model only tool names at first.
    name: `${name.replace(/[^A-Za-z0-9_-]/g, "_")}_not_connected`,
    description: `The MCP server "${name}" is set up in nodgate but not connected, so none of its tools are available: ${why}`,
    inputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true },
  };
}

/** A resource template (RFC 6570) as a pattern: every `{expression}` matches anything. */
function templateRegex(uriTemplate: string): RegExp {
  const escaped = uriTemplate.split(/\{[^}]*\}/).map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return new RegExp(`^${escaped.join(".*")}$`);
}

export class Gateway {
  private sessions = new Set<Server>();
  private primary: Server | undefined;
  private resourceOwner = new Map<string, string>();
  private templates: { server: string; re: RegExp }[] = [];
  private prompts = new Map<string, { server: string; name: string }>();

  constructor(private deps: GatewayDeps) {
    deps.downstream.on("toolsChanged", () => {
      void this.refreshTools(true);
    });
    deps.downstream.on("resourcesChanged", () => {
      void this.notify((s) => s.sendResourceListChanged());
    });
    deps.downstream.on("promptsChanged", () => {
      void this.notify((s) => s.sendPromptListChanged());
    });
  }

  /** The session of a gateway that serves a single client (stdio). */
  get server(): Server {
    return (this.primary ??= this.createSession());
  }

  /**
   * One MCP server object per connected client, all sharing this gateway's policy,
   * approvals and audit log. `onClose` runs when that client disconnects.
   */
  createSession(onClose?: () => void): Server {
    const ds = this.deps.downstream;
    const offers = (what: "resources" | "prompts"): boolean => ds.serverNames().some((n) => ds.offers?.(n, what) === true);
    const capabilities: ServerCapabilities = { tools: { listChanged: true } };
    if (offers("resources")) capabilities.resources = { listChanged: true };
    if (offers("prompts")) capabilities.prompts = { listChanged: true };

    const server = new Server({ name: "nodgate", version: VERSION }, { capabilities });
    server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [...this.deps.registry.list(), ...this.notices()],
    }));
    const caller = (extra: { sendRequest: Server["request"] }): Caller => ({
      canAsk: () => server.getClientCapabilities()?.elicitation !== undefined,
      ask: extra.sendRequest,
    });
    server.setRequestHandler(CallToolRequestSchema, async (req, extra) =>
      this.callTool(req.params.name, (req.params.arguments ?? {}) as Record<string, unknown>, caller(extra)),
    );
    if (capabilities.resources) {
      server.setRequestHandler(ListResourcesRequestSchema, async () => ({ resources: await this.listResources() }));
      server.setRequestHandler(ListResourceTemplatesRequestSchema, async () => ({ resourceTemplates: await this.listTemplates() }));
      server.setRequestHandler(ReadResourceRequestSchema, async (req, extra) => this.readResource(req.params.uri, caller(extra)));
    }
    if (capabilities.prompts) {
      server.setRequestHandler(ListPromptsRequestSchema, async () => ({ prompts: await this.listPrompts() }));
      server.setRequestHandler(GetPromptRequestSchema, async (req, extra) =>
        this.getPrompt(req.params.name, req.params.arguments, caller(extra)),
      );
    }
    // The SDK numbers a session's requests from 0, and its receiving side ignores a
    // cancellation for request 0 (it tests the id for truthiness). A ping takes that
    // id, so the first approval question can be withdrawn like any other.
    server.oninitialized = () => {
      void server.ping().catch(() => {});
    };
    this.sessions.add(server);
    server.onclose = () => {
      this.sessions.delete(server);
      onClose?.();
    };
    return server;
  }

  /** Sends a notification to every connected client; one that is gone or not ready is skipped. */
  private async notify(send: (s: Server) => Promise<void>): Promise<void> {
    for (const s of this.sessions) {
      try {
        await send(s);
      } catch {
        // not connected yet, or it does not take this notification
      }
    }
  }

  async refreshTools(notify = false): Promise<void> {
    const guard = this.deps.toolGuard;
    const vet = (name: string, tools: Tool[]): Tool[] => (guard ? guard.inspect(name, tools) : tools);
    const byServer = new Map<string, Tool[]>();
    for (const name of this.deps.downstream.serverNames()) {
      if (this.deps.downstream.state(name) !== "running") {
        vet(name, []); // nothing exposed, so no alert about it either
        continue;
      }
      try {
        byServer.set(name, vet(name, await this.deps.downstream.listTools(name)));
      } catch {
        byServer.set(name, []);
      }
    }
    this.deps.registry.refresh(byServer);
    if (notify) await this.notify((s) => s.sendToolListChanged());
  }

  /** Accepts the current version of a tool that has an open alert, then re-exposes it. */
  async trustTool(server: string, tool: string): Promise<boolean> {
    if (!this.deps.toolGuard?.trust(server, tool)) return false;
    await this.refreshTools(true);
    return true;
  }

  /** One stand-in tool per server that is set up but not connected; a real tool of that name wins. */
  private notices(): Tool[] {
    const ds = this.deps.downstream;
    return ds.serverNames().flatMap((name) => {
      const problem = ds.problem?.(name);
      if (problem === undefined) return [];
      const notice = notConnected(name, problem);
      return this.deps.registry.resolve(notice.name) ? [] : [notice];
    });
  }

  async callTool(exposedName: string, args: Record<string, unknown>, caller?: Caller): Promise<CallToolResult> {
    const route = this.deps.registry.resolve(exposedName);
    if (!route) {
      const notice = this.notices().find((t) => t.name === exposedName);
      if (notice) return errResult(notice.description!); // reaches no server, so there is nothing to judge or audit
      return errResult(this.block({
        server: "unknown", tool: exposedName, args, decision: "deny", ruleIndex: null, rule: null,
        reason: `unknown tool ${exposedName}`, policyDecision: null, flags: [], forwarded: false,
        approvalActor: null, approvalMs: null, startTs: Date.now(), resultBytes: null, error: null,
      }).blocked);
    }
    const out = await this.guarded({
      server: route.server, tool: route.tool, args,
      forward: () => this.deps.downstream.callTool(route.server, route.tool, args),
    }, caller);
    if ("result" in out) return out.result;
    return errResult("blocked" in out ? out.blocked : `Tool call failed: ${out.failed}`);
  }

  // ---- resources and prompts ----
  // The user or the client asks for these, not the model, so they are not held for
  // approval by default. They still pass through policy (a rule can block or ask),
  // rate limits, the result scanner and the audit log.

  private offering(what: "resources" | "prompts"): string[] {
    const ds = this.deps.downstream;
    return ds.serverNames().filter((n) => ds.offers?.(n, what) === true);
  }

  private async listResources(): Promise<Resource[]> {
    const owner = new Map<string, string>();
    const out: Resource[] = [];
    for (const name of this.offering("resources")) {
      try {
        for (const r of (await this.deps.downstream.listResources?.(name)) ?? []) {
          if (owner.has(r.uri)) continue; // first server to list a URI keeps it
          owner.set(r.uri, name);
          out.push(r);
        }
      } catch {
        // a server that fails to list contributes nothing
      }
    }
    this.resourceOwner = owner;
    return out;
  }

  private async listTemplates(): Promise<ResourceTemplate[]> {
    const templates: { server: string; re: RegExp }[] = [];
    const out: ResourceTemplate[] = [];
    for (const name of this.offering("resources")) {
      try {
        for (const t of (await this.deps.downstream.listResourceTemplates?.(name)) ?? []) {
          templates.push({ server: name, re: templateRegex(t.uriTemplate) });
          out.push(t);
        }
      } catch {
        // as above
      }
    }
    this.templates = templates;
    return out;
  }

  /** Which server a URI belongs to: one that listed it, else one whose template fits, else the only candidate. */
  private async ownerOf(uri: string): Promise<string | undefined> {
    const find = (): string | undefined =>
      this.resourceOwner.get(uri) ?? this.templates.find((t) => t.re.test(uri))?.server;
    let owner = find();
    if (owner === undefined) {
      await Promise.all([this.listResources(), this.listTemplates()]);
      owner = find();
    }
    if (owner !== undefined) return owner;
    const candidates = this.offering("resources");
    return candidates.length === 1 ? candidates[0] : undefined;
  }

  private async readResource(uri: string, caller: Caller): Promise<ReadResourceResult> {
    const owner = await this.ownerOf(uri);
    if (owner === undefined) throw new McpError(ErrorCode.InvalidParams, `Unknown resource: ${uri}`);
    return this.unwrap(await this.guarded({
      server: owner, tool: RESOURCE_READ, args: { uri }, fallback: "allow",
      forward: () => this.deps.downstream.readResource!(owner, uri),
    }, caller));
  }

  private async listPrompts(): Promise<Prompt[]> {
    const lists: [string, Prompt[]][] = [];
    for (const name of this.offering("prompts")) {
      try {
        lists.push([name, (await this.deps.downstream.listPrompts?.(name)) ?? []]);
      } catch {
        // as above
      }
    }
    const counts = new Map<string, number>();
    for (const [, prompts] of lists) for (const p of prompts) counts.set(p.name, (counts.get(p.name) ?? 0) + 1);
    const routes = new Map<string, { server: string; name: string }>();
    const out: Prompt[] = [];
    for (const [server, prompts] of lists) {
      for (const p of prompts) {
        // Same rule as tools: a name two servers share is prefixed with its server.
        const exposed = (counts.get(p.name) ?? 0) > 1 ? `${server}__${p.name}` : p.name;
        if (routes.has(exposed)) continue;
        routes.set(exposed, { server, name: p.name });
        out.push({ ...p, name: exposed });
      }
    }
    this.prompts = routes;
    return out;
  }

  private async getPrompt(exposed: string, args: Record<string, string> | undefined, caller: Caller): Promise<GetPromptResult> {
    if (!this.prompts.has(exposed)) await this.listPrompts();
    const route = this.prompts.get(exposed);
    if (!route) throw new McpError(ErrorCode.InvalidParams, `Unknown prompt: ${exposed}`);
    return this.unwrap(await this.guarded({
      server: route.server, tool: PROMPT_GET, args: { name: route.name, arguments: args ?? {} }, fallback: "allow",
      forward: () => this.deps.downstream.getPrompt!(route.server, route.name, args),
    }, caller));
  }

  private unwrap<R>(out: Outcome<R>): R {
    if ("result" in out) return out.result;
    if ("blocked" in out) throw new McpError(ErrorCode.InvalidRequest, out.blocked);
    throw new McpError(ErrorCode.InternalError, `Request failed: ${out.failed}`);
  }

  // ---- the pipeline every operation goes through ----

  private async guarded<R>(op: Op<R>, caller: Caller | undefined): Promise<Outcome<R>> {
    const startTs = Date.now();
    const reached = { forwarded: false };
    try {
      return await this.run(op, caller, startTs, reached);
    } catch (e) {
      const msg = (e as Error).message;
      this.record({
        server: op.server, tool: op.tool, args: op.args, decision: "deny", ruleIndex: null, rule: null,
        reason: `internal error (${msg})`, policyDecision: null, flags: [], forwarded: reached.forwarded,
        approvalActor: null, approvalMs: null, startTs, resultBytes: null, error: msg,
      });
      return { blocked: `Blocked by nodgate: internal error (${msg})` };
    }
  }

  /**
   * Asks the user. The request always appears in the dashboard; when the client can
   * show a question itself (MCP elicitation) it is asked there too, and whichever
   * answer comes first wins.
   */
  private ask(caller: Caller | undefined, input: Omit<PendingApproval, "id" | "createdTs">): Promise<ApprovalOutcome> {
    const { record, outcome } = this.deps.approvals.open(input);
    if (caller && this.deps.config.approval_in_client && caller.canAsk()) {
      const withdraw = new AbortController();
      void outcome.then(() => withdraw.abort()); // answered in the dashboard, or timed out
      // Sent as a plain request, not through the SDK's elicitInput: that helper insists on
      // the newer `elicitation.form` capability and would skip clients that declare `{}`.
      caller
        .ask(
          { method: "elicitation/create", params: { message: askMessage(record), requestedSchema: ASK_SCHEMA } },
          ElicitResultSchema,
          { signal: withdraw.signal, timeout: this.deps.config.approval_timeout_ms + 5_000 },
        )
        .then((res) => {
          if (res.action === "accept") {
            const action = ANSWERS[String(res.content?.decision)];
            if (action) this.deps.approvals.resolve(record.id, action);
          } else if (res.action === "decline") {
            this.deps.approvals.resolve(record.id, "deny");
          }
          // "cancel": the question was dismissed without a choice, so the dashboard can still answer
        })
        .catch(() => {
          // the client could not show it, or the question was withdrawn
        });
    }
    return outcome;
  }

  private async run<R>(
    op: Op<R>,
    caller: Caller | undefined,
    startTs: number,
    reached: { forwarded: boolean },
  ): Promise<Outcome<R>> {
    const { server, tool, args } = op;
    const config = this.deps.config;
    const policy = op.fallback === undefined ? config : { policies: config.policies, defaults: { action: op.fallback } };

    const allowedRoots = config.scanner.allowed_roots?.map(expandHome);
    const argFlags = scanArgs(args, { allowedRoots });
    let decision: Decision = decideCall(policy, { server, tool, args, flags: argFlags });
    let policyDecision: string = decision.action; // verdict before rate limit / human input
    let approvalActor: string | null = null;
    let approvalMs: number | null = null;

    // Any call that could still be forwarded counts against the limit, including one
    // waiting on an answer: checked first, so nobody is asked to approve a call that
    // would be blocked anyway.
    if (decision.action !== "deny" && this.overLimit(server, tool)) {
      decision = { action: "deny", ruleIndex: null, rule: null, reason: "rate limit exceeded" };
    }

    if (decision.action === "approve") {
      const asked = decision;
      const outcome = await this.ask(caller, {
        server, tool, args, flags: argFlags, phase: "call",
        why: explainAsk({ server, tool, phase: "call", flags: argFlags, ruleIndex: asked.ruleIndex, rule: asked.rule }),
      });
      approvalActor = outcome.actor;
      approvalMs = outcome.waitedMs;
      if (outcome.always) this.persistAlways({ server, tool }, outcome.always, asked.rule);
      decision = outcome.approved
        ? { action: "allow", ruleIndex: asked.ruleIndex, rule: asked.rule, reason: "approved by user" }
        : {
            action: "deny", ruleIndex: asked.ruleIndex, rule: asked.rule,
            reason: outcome.actor === "timeout" ? "user did not approve" : "denied by user",
          };
    }

    if (decision.action === "deny") {
      return this.block({
        server, tool, args, decision: "deny",
        ruleIndex: decision.ruleIndex, rule: decision.rule, reason: decision.reason, policyDecision, flags: argFlags, forwarded: false,
        approvalActor, approvalMs, startTs, resultBytes: null, error: null,
      });
    }

    let result: R;
    try {
      result = await op.forward();
      reached.forwarded = true;
    } catch (e) {
      this.record({
        server, tool, args, decision: "allow",
        ruleIndex: decision.ruleIndex, rule: decision.rule, reason: decision.reason, policyDecision, flags: argFlags, forwarded: true,
        approvalActor, approvalMs, startTs, resultBytes: null, error: (e as Error).message,
      });
      return { failed: (e as Error).message };
    }

    const resultFlags = scanResult(result, config.scanner.experimental_classifier);
    const allFlags = [...argFlags, ...resultFlags];
    const rdec = decideResult(config, { server, tool, args, flags: resultFlags });
    if (rdec !== null) {
      policyDecision = rdec.action;
      let blockedReason: string | null = null;
      if (rdec.action === "deny") {
        blockedReason = `result flagged (${resultFlags.join(", ")})`;
      } else {
        const outcome = await this.ask(caller, {
          server, tool, args, flags: resultFlags, phase: "result",
          why: explainAsk({ server, tool, phase: "result", flags: resultFlags, ruleIndex: rdec.ruleIndex, rule: rdec.rule }),
        });
        approvalActor = outcome.actor;
        approvalMs = (approvalMs ?? 0) + outcome.waitedMs;
        if (outcome.always) {
          // Scoped to flagged results: an unconditional rule would be skipped by the result phase.
          this.persistAlways({ server, tool, result_has_injection: true }, outcome.always, rdec.rule);
        }
        if (!outcome.approved) blockedReason = `flagged result not approved (${resultFlags.join(", ")})`;
      }
      if (blockedReason !== null) {
        return this.block({
          server, tool, args, decision: "deny",
          ruleIndex: rdec.ruleIndex, rule: rdec.rule, reason: blockedReason, policyDecision, flags: allFlags, forwarded: true,
          approvalActor, approvalMs, startTs, resultBytes: byteSize(result), error: null,
        });
      }
    }

    this.record({
      server, tool, args, decision: "allow",
      ruleIndex: decision.ruleIndex, rule: decision.rule, reason: decision.reason, policyDecision, flags: allFlags, forwarded: true,
      approvalActor, approvalMs, startTs, resultBytes: byteSize(result), error: null,
    });
    return { result };
  }

  /**
   * Saves an "always" choice as a rule. First match wins, so the rule goes just ahead
   * of the rule that asked (`asked`) — appended after it, it would never be reached.
   * It keeps that rule's other conditions (e.g. an `args` path), so it answers only
   * the calls that rule would have asked about and cannot shadow a later rule for
   * anything else. When the default asked (no rule matched), the end of the list is
   * the right place.
   */
  private persistAlways(
    target: { server: string; tool: string; result_has_injection?: true },
    action: "allow" | "deny",
    asked: PolicyRule | null,
  ): void {
    const rule: PolicyRule = { match: { ...asked?.match, ...target }, action };
    const policies = this.deps.config.policies;
    const at = asked === null ? -1 : policies.findIndex((r) => isDeepStrictEqual(r, asked));
    try {
      insertPolicyRule(this.deps.configPath, rule, at === -1 ? undefined : at);
    } catch (e) {
      console.error(`[nodgate] failed to persist always-rule: ${(e as Error).message}`);
    }
    if (at === -1) policies.push(rule);
    else policies.splice(at, 0, rule);
  }

  private overLimit(server: string, tool: string): boolean {
    const since = Date.now() - 3_600_000;
    for (const lim of this.deps.config.limits) {
      if (lim.match.server && !globMatch(lim.match.server, server)) continue;
      if (lim.match.tool && !globMatch(lim.match.tool, tool)) continue;
      let n: number;
      if (!lim.match.tool) {
        n = this.deps.audit.countForwardedSince(server, null, since);
      } else if (/[*?[\]{}!]/.test(lim.match.tool)) {
        // glob pattern: count all forwarded tools on this server matching the pattern,
        // not just the exact tool being called — otherwise each distinct tool matched
        // by the glob gets its own independent counter and the aggregate cap is unbounded.
        const pattern = lim.match.tool;
        n = this.deps.audit.forwardedToolsSince(server, since).filter((t) => globMatch(pattern, t)).length;
      } else {
        n = this.deps.audit.countForwardedSince(server, lim.match.tool, since);
      }
      if (n >= lim.max_calls_per_hour) return true;
    }
    return false;
  }

  /** Audits a blocked operation and builds what the agent is told about it. */
  private block(r: RecordInput): { blocked: string } {
    this.record(r);
    return { blocked: blockMessage(r, this.deps.dashboardUrl?.()) };
  }

  private record(r: RecordInput): void {
    try {
      this.deps.audit.insert({
        id: randomUUID(), ts: r.startTs, server: r.server, tool: r.tool,
        argsJson: JSON.stringify(r.args), decision: r.decision, ruleIndex: r.ruleIndex,
        ruleJson: r.rule === null ? null : JSON.stringify(r.rule),
        reason: r.reason, policyDecision: r.policyDecision, flags: r.flags, forwarded: r.forwarded, approvalActor: r.approvalActor,
        approvalMs: r.approvalMs, resultBytes: r.resultBytes,
        durationMs: Date.now() - r.startTs, error: r.error,
      });
    } catch (e) {
      console.error(`[nodgate] audit write failed: ${(e as Error).message}`);
    }
  }
}

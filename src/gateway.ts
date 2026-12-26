import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  type CallToolResult,
  type Tool,
} from "@modelcontextprotocol/sdk/types.js";
import type { PolicyRule, NodgateConfig } from "./config/schema.js";
import { expandHome } from "./config/load.js";
import { decideCall, decideResult, type Decision } from "./policy/engine.js";
import { globMatch } from "./policy/matcher.js";
import { insertPolicyRule } from "./policy/writer.js";
import { scanArgs, scanResult } from "./scanner/index.js";
import type { AuditStore } from "./audit/store.js";
import type { ApprovalManager } from "./approval/manager.js";
import type { ToolRegistry } from "./registry.js";
import type { ToolGuard } from "./toolguard.js";
import { blockMessage, explainAsk } from "./explain.js";

export interface GatewayDownstream {
  serverNames(): string[];
  state(name: string): string;
  listTools(name: string): Promise<Tool[]>;
  callTool(name: string, tool: string, args: Record<string, unknown>): Promise<CallToolResult>;
  on(event: "toolsChanged", fn: (server: string) => void): unknown;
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

export class Gateway {
  readonly server: Server;

  constructor(private deps: GatewayDeps) {
    this.server = new Server(
      { name: "nodgate", version: "0.1.0" },
      { capabilities: { tools: { listChanged: true } } },
    );
    this.server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: this.deps.registry.list(),
    }));
    this.server.setRequestHandler(CallToolRequestSchema, async (req) =>
      this.callTool(req.params.name, (req.params.arguments ?? {}) as Record<string, unknown>),
    );
    deps.downstream.on("toolsChanged", () => {
      void this.refreshTools(true);
    });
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
    if (notify) {
      try {
        await this.server.sendToolListChanged();
      } catch {
        // not connected yet — fine
      }
    }
  }

  /** Accepts the current version of a tool that has an open alert, then re-exposes it. */
  async trustTool(server: string, tool: string): Promise<boolean> {
    if (!this.deps.toolGuard?.trust(server, tool)) return false;
    await this.refreshTools(true);
    return true;
  }

  async callTool(exposedName: string, args: Record<string, unknown>): Promise<CallToolResult> {
    const startTs = Date.now();
    const reached: { server: string; forwarded: boolean } = { server: "unknown", forwarded: false };
    try {
      return await this.pipeline(exposedName, args, startTs, reached);
    } catch (e) {
      const msg = (e as Error).message;
      this.record({
        server: reached.server, tool: exposedName, args, decision: "deny", ruleIndex: null, rule: null,
        reason: `internal error (${msg})`, policyDecision: null, flags: [], forwarded: reached.forwarded,
        approvalActor: null, approvalMs: null, startTs, resultBytes: null, error: msg,
      });
      return errResult(`Blocked by nodgate: internal error (${msg})`);
    }
  }

  private async pipeline(
    exposedName: string,
    args: Record<string, unknown>,
    startTs: number,
    reached: { server: string; forwarded: boolean },
  ): Promise<CallToolResult> {
    const route = this.deps.registry.resolve(exposedName);
    if (!route) {
      return this.blocked({
        server: "unknown", tool: exposedName, args, decision: "deny", ruleIndex: null, rule: null,
        reason: `unknown tool ${exposedName}`, policyDecision: null, flags: [], forwarded: false,
        approvalActor: null, approvalMs: null, startTs, resultBytes: null, error: null,
      });
    }
    reached.server = route.server;

    const allowedRoots = this.deps.config.scanner.allowed_roots?.map(expandHome);
    const argFlags = scanArgs(args, { allowedRoots });
    let decision: Decision = decideCall(this.deps.config, {
      server: route.server, tool: route.tool, args, flags: argFlags,
    });
    let policyDecision: string = decision.action; // verdict before rate limit / human input
    let approvalActor: string | null = null;
    let approvalMs: number | null = null;

    // Any call that could still be forwarded counts against the limit, including one
    // waiting on a click: checked first, so nobody is asked to approve a call that
    // would be blocked anyway.
    if (decision.action !== "deny" && this.overLimit(route.server, route.tool)) {
      decision = { action: "deny", ruleIndex: null, rule: null, reason: "rate limit exceeded" };
    }

    if (decision.action === "approve") {
      const asked = decision;
      const outcome = await this.deps.approvals.request({
        server: route.server, tool: route.tool, args, flags: argFlags, phase: "call",
        why: explainAsk({ server: route.server, tool: route.tool, phase: "call", flags: argFlags, ruleIndex: asked.ruleIndex, rule: asked.rule }),
      });
      approvalActor = outcome.actor;
      approvalMs = outcome.waitedMs;
      if (outcome.always) {
        this.persistAlways({ server: route.server, tool: route.tool }, outcome.always, asked.rule);
      }
      decision = outcome.approved
        ? { action: "allow", ruleIndex: asked.ruleIndex, rule: asked.rule, reason: "approved by user" }
        : {
            action: "deny", ruleIndex: asked.ruleIndex, rule: asked.rule,
            reason: outcome.actor === "timeout" ? "user did not approve" : "denied by user",
          };
    }

    if (decision.action === "deny") {
      return this.blocked({
        server: route.server, tool: route.tool, args, decision: "deny",
        ruleIndex: decision.ruleIndex, rule: decision.rule, reason: decision.reason, policyDecision, flags: argFlags, forwarded: false,
        approvalActor, approvalMs, startTs, resultBytes: null, error: null,
      });
    }

    let result: CallToolResult;
    try {
      result = await this.deps.downstream.callTool(route.server, route.tool, args);
      reached.forwarded = true;
    } catch (e) {
      this.record({
        server: route.server, tool: route.tool, args, decision: "allow",
        ruleIndex: decision.ruleIndex, rule: decision.rule, reason: decision.reason, policyDecision, flags: argFlags, forwarded: true,
        approvalActor, approvalMs, startTs, resultBytes: null, error: (e as Error).message,
      });
      return errResult(`Tool call failed: ${(e as Error).message}`);
    }

    const resultFlags = scanResult(result);
    const allFlags = [...argFlags, ...resultFlags];
    const rdec = decideResult(this.deps.config, {
      server: route.server, tool: route.tool, args, flags: resultFlags,
    });
    if (rdec !== null) {
      policyDecision = rdec.action;
      let blockedReason: string | null = null;
      if (rdec.action === "deny") {
        blockedReason = `result flagged (${resultFlags.join(", ")})`;
      } else {
        const outcome = await this.deps.approvals.request({
          server: route.server, tool: route.tool, args, flags: resultFlags, phase: "result",
          why: explainAsk({ server: route.server, tool: route.tool, phase: "result", flags: resultFlags, ruleIndex: rdec.ruleIndex, rule: rdec.rule }),
        });
        approvalActor = outcome.actor;
        approvalMs = (approvalMs ?? 0) + outcome.waitedMs;
        if (outcome.always) {
          // Scoped to flagged results: an unconditional rule would be skipped by the result phase.
          this.persistAlways(
            { server: route.server, tool: route.tool, result_has_injection: true }, outcome.always, rdec.rule,
          );
        }
        if (!outcome.approved) blockedReason = `flagged result not approved (${resultFlags.join(", ")})`;
      }
      if (blockedReason !== null) {
        return this.blocked({
          server: route.server, tool: route.tool, args, decision: "deny",
          ruleIndex: rdec.ruleIndex, rule: rdec.rule, reason: blockedReason, policyDecision, flags: allFlags, forwarded: true,
          approvalActor, approvalMs, startTs, resultBytes: byteSize(result), error: null,
        });
      }
    }

    this.record({
      server: route.server, tool: route.tool, args, decision: "allow",
      ruleIndex: decision.ruleIndex, rule: decision.rule, reason: decision.reason, policyDecision, flags: allFlags, forwarded: true,
      approvalActor, approvalMs, startTs, resultBytes: byteSize(result), error: null,
    });
    return result;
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

  /** Audits a blocked call and builds what the agent is told about it. */
  private blocked(r: RecordInput): CallToolResult {
    this.record(r);
    return errResult(blockMessage(r, this.deps.dashboardUrl?.()));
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

import type { Action, Match, PolicyRule } from "../config/schema.js";
import { argsMatch, globMatch } from "./matcher.js";

export interface PolicyInput {
  server: string;
  tool: string;
  args: Record<string, unknown>;
  flags: string[];
}

export interface Decision {
  action: Action;
  ruleIndex: number | null;
  /** The rule that decided, captured at decision time: an index goes stale when rules are reordered. */
  rule: PolicyRule | null;
  reason: string;
}

const isArgFlag = (f: string): boolean => f.startsWith("secret:") || f.startsWith("path:");
const isResultFlag = (f: string): boolean => f.startsWith("injection:");

export interface PolicyConfig {
  policies: PolicyRule[];
  defaults: { action: Action };
}

function ruleMatches(m: Match, input: PolicyInput): boolean {
  if (m.server !== undefined && !globMatch(m.server, input.server)) return false;
  if (m.tool !== undefined && !globMatch(m.tool, input.tool)) return false;
  if (m.args !== undefined && !argsMatch(m.args, input.args)) return false;
  if (m.args_contain_secret !== undefined) {
    const has = input.flags.some(isArgFlag);
    if (has !== m.args_contain_secret) return false;
  }
  if (m.result_has_injection !== undefined) {
    const has = input.flags.some(isResultFlag);
    if (has !== m.result_has_injection) return false;
  }
  return true;
}

export function evaluate(cfg: PolicyConfig, input: PolicyInput): Decision {
  for (let i = 0; i < cfg.policies.length; i++) {
    if (ruleMatches(cfg.policies[i].match, input)) {
      return { action: cfg.policies[i].action, ruleIndex: i, rule: cfg.policies[i], reason: `matched policy #${i}` };
    }
  }
  return { action: cfg.defaults.action, ruleIndex: null, rule: null, reason: "default action" };
}

export function evaluateArgsPhase(cfg: PolicyConfig, input: PolicyInput): Decision | null {
  for (let i = 0; i < cfg.policies.length; i++) {
    const rule = cfg.policies[i];
    if (rule.match.args_contain_secret === undefined) continue;
    if (ruleMatches(rule.match, input)) {
      return { action: rule.action, ruleIndex: i, rule, reason: `matched policy #${i} (args phase)` };
    }
  }
  return null;
}

export function evaluateResultPhase(cfg: PolicyConfig, input: PolicyInput): Decision {
  for (let i = 0; i < cfg.policies.length; i++) {
    const rule = cfg.policies[i];
    if (rule.match.result_has_injection === undefined) continue;
    if (ruleMatches(rule.match, input)) {
      return { action: rule.action, ruleIndex: i, rule, reason: `matched policy #${i} (result phase)` };
    }
  }
  return { action: "approve", ruleIndex: null, rule: null, reason: "default: injection flags escalate to approval" };
}

/**
 * The verdict on a call before it is forwarded: first match wins, then a deny rule
 * on secret/path flags overrides an earlier allow (it never downgrades a deny).
 * The gateway and `simulate` both decide through here, so a preview cannot drift
 * from what the live gateway does.
 */
export function decideCall(cfg: PolicyConfig, input: PolicyInput): Decision {
  const base = evaluate(cfg, input);
  if (!input.flags.some(isArgFlag)) return base;
  const escalated = evaluateArgsPhase(cfg, input);
  return escalated !== null && escalated.action === "deny" ? escalated : base;
}

/**
 * The verdict on a returned result, given its scanner flags: `deny` or `approve`,
 * or null when the result may pass (nothing flagged, or a rule explicitly allows it).
 */
export function decideResult(cfg: PolicyConfig, input: PolicyInput): Decision | null {
  if (!input.flags.some(isResultFlag)) return null;
  const d = evaluateResultPhase(cfg, input);
  return d.action === "allow" ? null : d;
}

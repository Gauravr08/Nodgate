import { createHash } from "node:crypto";
import type { AuditRecord } from "./audit/store.js";
import type { PolicyRule } from "./config/schema.js";
import { describeRule } from "./explain.js";
import { decideCall, type PolicyConfig, type PolicyInput } from "./policy/engine.js";

// Turns repeated answers into rules: a tool the user approved every time is a rule
// waiting to be written. Each suggestion is replayed against the whole history with
// the gateway's own decision function, and dropped if it would reverse any answer
// the user gave or loosen any call the policy blocked.

export interface Suggestion {
  /** Stable for the same rule at the same place, so a client can name the one it means. */
  id: string;
  rule: PolicyRule;
  /** Insert before the rule at this position (the one that keeps asking); null = end of the list. */
  index: number | null;
  approved: number;
  denied: number;
  /** Past calls that would no longer have stopped to ask. */
  saves: number;
  text: string;
}

/** Answers needed, all the same way, before a rule is suggested. */
export const MIN_ANSWERS = 3;

const isArgFlag = (f: string): boolean => f.startsWith("secret:") || f.startsWith("path:");

function inputOf(r: AuditRecord): PolicyInput {
  let args: Record<string, unknown> = {};
  try {
    const v = JSON.parse(r.argsJson) as unknown;
    if (v !== null && typeof v === "object") args = v as Record<string, unknown>;
  } catch {
    // unreadable args: judge the call on server and tool alone
  }
  return { server: r.server, tool: r.tool, args, flags: r.flags.filter(isArgFlag) };
}

/** What the user answered when asked before the call ran; null if they were not asked or did not answer. */
function answer(r: AuditRecord): "allow" | "deny" | null {
  if (r.approvalActor !== "user") return null;
  if (r.reason === "approved by user") return "allow";
  if (r.reason === "denied by user") return "deny";
  return null;
}

function withRule(cfg: PolicyConfig, rule: PolicyRule, index: number | null): PolicyConfig {
  const policies = [...cfg.policies];
  if (index === null) policies.push(rule);
  else policies.splice(index, 0, rule);
  return { ...cfg, policies };
}

export function suggestRules(cfg: PolicyConfig, records: AuditRecord[], min = MIN_ANSWERS): Suggestion[] {
  const judged = records.map((r) => ({ r, input: inputOf(r), answer: answer(r), now: decideCall(cfg, inputOf(r)) }));

  const groups = new Map<string, typeof judged>();
  for (const j of judged) {
    // Evidence is a clean call the user answered and the policy would still ask about.
    if (j.answer === null || j.input.flags.length > 0 || j.now.action !== "approve") continue;
    const key = `${j.r.server}\u0000${j.r.tool}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(j);
  }

  const out: Suggestion[] = [];
  for (const group of groups.values()) {
    const approved = group.filter((j) => j.answer === "allow").length;
    const denied = group.length - approved;
    if (approved > 0 && denied > 0) continue; // the user decides case by case: leave it asking
    if (group.length < min) continue;
    const action = approved > 0 ? "allow" : "deny";

    const latest = group.reduce((a, b) => (b.r.ts > a.r.ts ? b : a));
    const { server, tool } = latest.r;
    // Same shape as an "always" click: ahead of the rule that asked, keeping its conditions.
    const rule: PolicyRule = { match: { ...latest.now.rule?.match, server, tool }, action };
    const index = latest.now.ruleIndex;
    const proposed = withRule(cfg, rule, index);

    let saves = 0;
    let contradicted = false;
    for (const j of judged) {
      const after = decideCall(proposed, j.input).action;
      if (after === j.now.action) continue;
      if (j.now.action === "deny" || (j.answer !== null && j.answer !== after)) {
        contradicted = true;
        break;
      }
      saves++;
    }
    if (contradicted || saves === 0) continue;

    const times = (n: number): string => (n === 1 ? "once" : `${n} times`);
    const text = action === "allow"
      ? `You approved ${server} › ${tool} ${times(approved)} and never refused it.`
      : `You refused ${server} › ${tool} ${times(denied)} and never approved it.`;
    out.push({
      id: createHash("sha256").update(JSON.stringify([rule, index])).digest("hex").slice(0, 12),
      rule, index, approved, denied, saves,
      text: `${text} Suggested rule: ${describeRule(rule)}.`,
    });
  }
  return out.sort((a, b) => b.saves - a.saves);
}

export function formatSuggestions(list: Suggestion[]): string {
  if (list.length === 0) {
    return `No suggestions yet. A rule is suggested once you have answered the same way ${MIN_ANSWERS} times for a tool.`;
  }
  const lines = list.map((s, i) =>
    `${i + 1}. ${s.text}\n   It would have saved ${s.saves} approval${s.saves === 1 ? "" : "s"} and reverses none of your past answers.`);
  lines.push("", "Add one with `nodgate suggest --apply <number>`, or all with `--apply all`.");
  return lines.join("\n");
}

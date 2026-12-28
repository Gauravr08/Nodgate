import type { AuditRecord } from "./audit/store.js";
import type { PolicyRule } from "./config/schema.js";

// Plain-English wording for decisions. The audit `reason` stays a short stable code
// ("matched policy #2", "rate limit exceeded"); this turns it, with the rule and the
// scanner flags, into a sentence for the agent, the dashboard and the approval card.

const FLAG_LABELS: Record<string, string> = {
  "secret:aws-access-key": "an AWS access key",
  "secret:github-token": "a GitHub token",
  "secret:private-key": "a private key",
  "secret:jwt": "a login token (JWT)",
  "secret:slack-token": "a Slack token",
  "secret:high-entropy": "a long random string that looks like a key",
  "secret:unserializable": "arguments that could not be inspected",
  "path:outside-roots": "a file path outside the allowed folders",
  "injection:experimental-classifier": "a possible instruction flagged by the experimental classifier",
  "injection:override-phrase": "text telling the model to ignore its instructions",
  "injection:system-prompt": "text posing as a system message",
  "injection:hidden-marker": "instructions hidden in a comment",
  "injection:zero-width": "text hidden with invisible characters",
  "injection:base64-blob": "instructions hidden in encoded text",
  "injection:ansi-escape": "terminal control codes",
};

function list(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** "an AWS access key and a file path outside the allowed folders" */
export function describeFlags(flags: string[]): string {
  return list([...new Set(flags.map((f) => FLAG_LABELS[f] ?? f))]);
}

const VERB = { allow: "allow", deny: "block", approve: "ask before" } as const;

/** "block any tool when the request contains a secret", "ask before apify › call-actor" */
export function describeRule(rule: PolicyRule): string {
  const m = rule.match;
  const server = m.server !== undefined && m.server !== "*" ? m.server : null;
  const tool = m.tool !== undefined && m.tool !== "*" ? m.tool : null;
  const target =
    server && tool ? `${server} › ${tool}`
    : tool ? `${tool} on any server`
    : server ? `any tool on ${server}`
    : "any tool";
  const when: string[] = [];
  for (const [k, v] of Object.entries(m.args ?? {})) {
    when.push(`${k} matches ${typeof v === "string" ? v : JSON.stringify(v)}`);
  }
  if (m.args_contain_secret === true) when.push("the request contains a secret or a path outside the allowed folders");
  if (m.args_contain_secret === false) when.push("the request contains no secret");
  if (m.result_has_injection === true) when.push("the reply looks like a prompt injection");
  if (m.result_has_injection === false) when.push("the reply is clean");
  return `${VERB[rule.action]} ${target}${when.length ? ` when ${when.join(" and ")}` : ""}`;
}

export interface Explainable {
  server: string;
  tool: string;
  decision: string;
  reason: string | null;
  ruleIndex: number | null;
  rule: PolicyRule | null;
  flags: string[];
  approvalActor: string | null;
}

const isArgFlag = (f: string): boolean => f.startsWith("secret:") || f.startsWith("path:");
const isResultFlag = (f: string): boolean => f.startsWith("injection:");

/** Rules are numbered from 1 here, as in the dashboard's rule cards. */
function ruleText(r: Pick<Explainable, "rule" | "ruleIndex">): string | null {
  if (r.ruleIndex === null) return null;
  return r.rule ? `rule ${r.ruleIndex + 1} (${describeRule(r.rule)})` : `rule ${r.ruleIndex + 1}`;
}

/** Why a call ended the way it did, in one or two sentences that fit both the agent and the dashboard. */
export function explain(r: Explainable): string {
  const reason = r.reason ?? "";
  const rule = ruleText(r);
  const target = `${r.server} › ${r.tool}`;
  const argFlags = r.flags.filter(isArgFlag);
  const resultFlags = r.flags.filter(isResultFlag);
  const flaggedReply = describeFlags(resultFlags) || "something suspicious";

  if (reason.startsWith("unknown tool")) return `There is no tool named ${r.tool}.`;
  if (reason.startsWith("internal error")) return `nodgate hit an ${reason} and blocked the call to be safe.`;
  if (reason === "rate limit exceeded") return `The hourly call limit covering ${target} has been reached.`;
  if (reason.startsWith("result flagged")) {
    return `The tool ran, but its reply contained ${flaggedReply}, which ${rule ?? "the policy"} blocks. The reply was withheld.`;
  }
  if (reason.startsWith("flagged result not approved")) {
    const how = r.approvalActor === "timeout" ? "nobody approved it in time" : "the user rejected it";
    return `The tool ran, but its reply contained ${flaggedReply} and ${how}. The reply was withheld.`;
  }

  const asked = rule ? `${rule} asks first` : `no rule covers ${target}, so the default is to ask`;
  if (reason === "approved by user") return withReplyNote(`The user approved it (${asked}).`, r, resultFlags);
  if (reason === "denied by user") return `The user denied it (${asked}).`;
  if (reason === "user did not approve") return `Nobody approved it in time, so it was denied (${asked}).`;

  if (reason === "default action") {
    const what = r.decision === "allow" ? "allow it" : "block it";
    return withReplyNote(`No rule covers ${target}, so the default applies: ${what}.`, r, resultFlags);
  }
  if (r.decision === "ask") return `Left to the client's own permission prompt (${rule ?? "a rule"} asks first).`;
  if (rule !== null && reason.startsWith("matched policy")) {
    // "(args phase)" marks a secret rule even on old rows that carry no rule snapshot.
    const secretRule = r.rule?.match.args_contain_secret === true || reason.includes("(args phase)");
    if (r.decision === "deny" && argFlags.length > 0 && secretRule) {
      return `The request contains ${describeFlags(argFlags)}, which ${rule} blocks.`;
    }
    return withReplyNote(`${r.decision === "allow" ? "Allowed" : "Blocked"} by ${rule}.`, r, resultFlags);
  }
  return reason;
}

function withReplyNote(text: string, r: Explainable, resultFlags: string[]): string {
  if (r.decision !== "allow" || resultFlags.length === 0 || r.approvalActor !== "user") return text;
  return `${text} Its reply contained ${describeFlags(resultFlags)} and the user approved it.`;
}

export function explainRecord(r: AuditRecord): string {
  let rule: PolicyRule | null = null;
  try {
    rule = r.ruleJson === null ? null : (JSON.parse(r.ruleJson) as PolicyRule);
  } catch { /* an unreadable snapshot falls back to the rule number */ }
  return explain({ ...r, rule });
}

/**
 * What the agent is told when a call is blocked: the explanation plus, where it helps,
 * what the user can do about it. `dashboardUrl` is included when known.
 */
export function blockMessage(r: Explainable, dashboardUrl?: string): string {
  const reason = r.reason ?? "";
  const dash = `the nodgate dashboard${dashboardUrl ? ` (${dashboardUrl})` : ""}`;
  let hint = "";
  if (reason === "user did not approve" || (reason.startsWith("flagged result not approved") && r.approvalActor === "timeout")) {
    hint = ` Ask the user to open ${dash} to answer approval requests, then try again.`;
  } else if (reason === "rate limit exceeded") {
    hint = ` Try again later, or the user can raise the limit in ${dash}.`;
  } else if (reason.startsWith("unknown tool")) {
    hint = ` If it should exist, the user can check for tool alerts in ${dash}.`;
  } else if (reason === "default action" || reason.startsWith("matched policy") || reason.startsWith("result flagged")) {
    hint = ` The user can change this rule in ${dash}.`;
  }
  return `Blocked by nodgate: ${explain(r)}${hint}`;
}

/** Shown on an approval card: why nodgate is asking. */
export function explainAsk(input: {
  server: string;
  tool: string;
  phase: "call" | "result";
  flags: string[];
  ruleIndex: number | null;
  rule: PolicyRule | null;
}): string {
  const rule = ruleText(input);
  if (input.phase === "result") {
    return `The tool has already run. Its reply contains ${describeFlags(input.flags.filter(isResultFlag)) || "something suspicious"}; approve to pass the reply on to the agent.`;
  }
  return rule
    ? `Asking because of ${rule}.`
    : `Asking because no rule covers ${input.server} › ${input.tool}, and the default is to ask.`;
}

import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import path from "node:path";
import { nodgateHome } from "./home.js";
import { AuditStore } from "./audit/store.js";
import { expandHome, loadConfig } from "./config/load.js";
import type { NodgateConfig, PolicyRule } from "./config/schema.js";
import { blockMessage, explainAsk } from "./explain.js";
import { decideCall } from "./policy/engine.js";
import { scanArgs } from "./scanner/index.js";

// The adapter for Claude Code's PreToolUse hook. The gateway only sees MCP calls;
// this puts the same rules in front of the client's own tools (Bash, Write, Edit...)
// and of MCP servers that are connected directly instead of through nodgate.

/** The server name the client's built-in tools go by in rules: `{ server: claude-code, tool: Bash }`. */
export const HOOK_SERVER = "claude-code";

/** Ends the audit `reason` of a hook verdict, so replay tools can tell it from a gateway decision. */
export const HOOK_MARK = "(hook)";

export interface HookInput {
  hook_event_name?: string;
  tool_name?: string;
  tool_input?: unknown;
}

export interface HookVerdict {
  decision: "allow" | "deny" | "ask";
  reason: string;
}

interface Judged {
  verdict: HookVerdict;
  server: string;
  tool: string;
  args: Record<string, unknown>;
  flags: string[];
  ruleIndex: number;
  rule: PolicyRule;
  policyReason: string;
}

/** `mcp__github__create_issue` is server `github`, tool `create_issue`; anything else is a built-in tool. */
function target(toolName: string): { server: string; tool: string } {
  const m = /^mcp__(.+?)__(.+)$/.exec(toolName);
  return m ? { server: m[1], tool: m[2] } : { server: HOOK_SERVER, tool: toolName };
}

const PATH_KEYS = ["file_path", "path", "notebook_path"];

function scan(args: Record<string, unknown>, allowedRoots: string[] | undefined): string[] {
  // Named secret patterns only. The entropy heuristic fires on ordinary code and long
  // paths, which is most of what Write, Edit and Bash carry.
  const flags = scanArgs(args).filter((f) => f !== "secret:high-entropy");
  // Only fields that are file paths: a shell command starting with "/" is not one.
  const paths = PATH_KEYS.map((k) => args[k]).filter((v) => typeof v === "string");
  if (scanArgs(paths, { allowedRoots }).includes("path:outside-roots")) flags.push("path:outside-roots");
  return flags;
}

/**
 * The verdict for one tool call, or null to say nothing and let the client's own
 * permission flow decide. nodgate only speaks when a rule matches: the config's
 * default action is for MCP calls and is not applied here. A rule that names no
 * `server` can tighten (deny, ask) but never loosens: an allow skips the client's
 * own prompt, so it has to be written for this server on purpose.
 */
export function judgeHook(cfg: NodgateConfig, input: HookInput): Judged | null {
  if (input.hook_event_name !== undefined && input.hook_event_name !== "PreToolUse") return null;
  if (typeof input.tool_name !== "string" || input.tool_name === "") return null;
  const { server, tool } = target(input.tool_name);
  if (server === "nodgate") return null; // the gateway judges its own calls
  const args = input.tool_input !== null && typeof input.tool_input === "object" && !Array.isArray(input.tool_input)
    ? (input.tool_input as Record<string, unknown>)
    : {};
  const flags = scan(args, cfg.scanner.allowed_roots?.map(expandHome));
  const d = decideCall({ policies: cfg.policies, defaults: { action: "allow" } }, { server, tool, args, flags });
  if (d.ruleIndex === null || d.rule === null) return null;
  if (d.action === "allow" && d.rule.match.server === undefined) return null;

  const common = { server, tool, flags, ruleIndex: d.ruleIndex, rule: d.rule };
  let verdict: HookVerdict;
  if (d.action === "deny") {
    verdict = { decision: "deny", reason: blockMessage({ ...common, decision: "deny", reason: d.reason, approvalActor: null }) };
  } else if (d.action === "approve") {
    verdict = { decision: "ask", reason: `nodgate: ${explainAsk({ ...common, phase: "call" })}` };
  } else {
    verdict = { decision: "allow", reason: `nodgate: allowed by rule ${d.ruleIndex + 1}` };
  }
  return { verdict, args, policyReason: `${d.reason} ${HOOK_MARK}`, ...common };
}

/** What the hook prints for the client; an empty string means "no opinion". */
export function hookOutput(v: HookVerdict | null): string {
  if (v === null) return "";
  return JSON.stringify({
    hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: v.decision, permissionDecisionReason: v.reason },
  });
}

/** Judges one hook payload against the config at `configPath` and writes the verdict to the audit log. */
export function runHook(configPath: string, stdin: string): string {
  const cfg = loadConfig(configPath, { resolveServerEnv: false });
  const judged = judgeHook(cfg, JSON.parse(stdin) as HookInput);
  if (judged === null) return "";
  const audit = new AuditStore(cfg.audit.db_path);
  try {
    const now = Date.now();
    audit.insert({
      id: randomUUID(), ts: now, server: judged.server, tool: judged.tool, argsJson: JSON.stringify(judged.args),
      // "ask" hands the call to the client's own prompt; what the user answers there is not reported back.
      decision: judged.verdict.decision, ruleIndex: judged.ruleIndex, ruleJson: JSON.stringify(judged.rule),
      reason: judged.policyReason, policyDecision: judged.verdict.decision === "ask" ? "approve" : judged.verdict.decision,
      flags: judged.flags, forwarded: false, approvalActor: null, approvalMs: null, resultBytes: null, durationMs: 0, error: null,
    });
  } finally {
    audit.close();
  }
  return hookOutput(judged.verdict);
}

function readStdin(): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    process.stdin.on("data", (c: Buffer) => chunks.push(c));
    process.stdin.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    process.stdin.on("error", reject);
  });
}

/**
 * `nodgate hook [--config <path>]`. A failure here (unreadable config, locked
 * database) exits 1, which the client reports but does not treat as a block: a
 * broken hook that refused every tool would leave the user unable to fix it from
 * inside the client. Only a rule's verdict can stop a call.
 */
export async function runHookCli(argv: string[]): Promise<void> {
  const i = argv.indexOf("--config");
  const given = i !== -1 ? argv[i + 1] : undefined;
  const configPath = given !== undefined
    ? path.resolve(given)
    : existsSync("nodgate.yaml") ? path.resolve("nodgate.yaml") : path.join(nodgateHome(), "nodgate.yaml");
  try {
    const out = runHook(configPath, await readStdin());
    if (out) process.stdout.write(out + "\n");
  } catch (e) {
    console.error(`[nodgate] hook could not run, the call was not checked: ${(e as Error).message}`);
    process.exitCode = 1;
  }
}

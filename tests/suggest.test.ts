import { describe, it, expect } from "vitest";
import type { AuditRecord } from "../src/audit/store.js";
import type { PolicyRule } from "../src/config/schema.js";
import { decideCall } from "../src/policy/engine.js";
import { formatSuggestions, suggestRules } from "../src/suggest.js";

let n = 0;
function rec(over: Partial<AuditRecord>): AuditRecord {
  n++;
  return {
    id: `r${n}`, ts: n, server: "apify", tool: "call-actor", argsJson: "{}", decision: "allow",
    ruleIndex: null, ruleJson: null, reason: "approved by user", policyDecision: "approve", flags: [],
    forwarded: true, approvalActor: "user", approvalMs: 900, resultBytes: 10, durationMs: 5, error: null,
    ...over,
  };
}
const approved = (over: Partial<AuditRecord> = {}) => rec(over);
const refused = (over: Partial<AuditRecord> = {}) =>
  rec({ decision: "deny", reason: "denied by user", forwarded: false, ...over });
const times = <T>(k: number, f: () => T): T[] => Array.from({ length: k }, f);

const secretDeny: PolicyRule = { match: { args_contain_secret: true }, action: "deny" };
const cfg = (policies: PolicyRule[] = [secretDeny]) => ({ policies, defaults: { action: "approve" as const } });

describe("suggestRules", () => {
  it("suggests allowing a tool the user approved every time", () => {
    const [s] = suggestRules(cfg(), times(4, approved));
    expect(s.rule).toEqual({ match: { server: "apify", tool: "call-actor" }, action: "allow" });
    expect(s.index).toBeNull(); // the default asked, so the end of the list is right
    expect(s).toMatchObject({ approved: 4, denied: 0, saves: 4 });
    expect(s.text).toBe("You approved apify › call-actor 4 times and never refused it. Suggested rule: allow apify › call-actor.");
  });

  it("suggests blocking a tool the user refused every time", () => {
    const [s] = suggestRules(cfg(), times(3, refused));
    expect(s.rule.action).toBe("deny");
    expect(s.text).toContain("You refused apify › call-actor 3 times and never approved it.");
  });

  it("waits for enough answers, and stays quiet when the user decides case by case", () => {
    expect(suggestRules(cfg(), times(2, approved))).toEqual([]);
    expect(suggestRules(cfg(), [...times(5, approved), refused()])).toEqual([]);
  });

  it("ignores timeouts and calls nobody was asked about", () => {
    const rows = [
      ...times(3, () => rec({ approvalActor: "timeout", reason: "user did not approve", decision: "deny" })),
      ...times(3, () => rec({ approvalActor: null, reason: "matched policy #1", policyDecision: "allow" })),
    ];
    expect(suggestRules(cfg(), rows)).toEqual([]);
  });

  it("does not count approvals of calls that carried a secret or an outside path", () => {
    const rows = times(4, () => approved({ flags: ["path:outside-roots"] }));
    expect(suggestRules(cfg([]), rows)).toEqual([]);
  });

  it("stops suggesting once the policy already answers the call", () => {
    const rows = times(4, approved);
    const [s] = suggestRules(cfg(), rows);
    expect(suggestRules(cfg([secretDeny, s.rule]), rows)).toEqual([]);
  });

  it("goes ahead of the rule that keeps asking and inherits its conditions", () => {
    const asks: PolicyRule = { match: { server: "fs", args: { path: "/work/**" } }, action: "approve" };
    const rows = times(3, () => approved({ server: "fs", tool: "write_file", argsJson: JSON.stringify({ path: "/work/a.txt" }) }));
    const policies = [secretDeny, asks];
    const [s] = suggestRules(cfg(policies), rows);
    expect(s.index).toBe(1);
    expect(s.rule).toEqual({ match: { server: "fs", args: { path: "/work/**" }, tool: "write_file" }, action: "allow" });
    // in place, it answers those calls and nothing outside the inherited condition
    const next = { policies: [secretDeny, s.rule, asks], defaults: { action: "deny" as const } };
    expect(decideCall(next, { server: "fs", tool: "write_file", args: { path: "/work/a.txt" }, flags: [] }).action).toBe("allow");
    expect(decideCall(next, { server: "fs", tool: "write_file", args: { path: "/etc/passwd" }, flags: [] }).action).toBe("deny");
  });

  it("stays quiet when the answer depends on the arguments", () => {
    // Approved three times under the default; refused when the path was different and a rule asked.
    const asks: PolicyRule = { match: { server: "fs", args: { path: "/work/**" } }, action: "approve" };
    const write = (p: string, over: Partial<AuditRecord> = {}) =>
      rec({ server: "fs", tool: "write_file", argsJson: JSON.stringify({ path: p }), ...over });
    const rows = [
      write("/tmp/a"), write("/tmp/b"), write("/tmp/c"),
      write("/work/x", { decision: "deny", reason: "denied by user", forwarded: false }),
    ];
    // mixed answers for the tool: no suggestion at all
    expect(suggestRules(cfg([asks]), rows)).toEqual([]);
  });

  it("orders by how many approvals each would have saved", () => {
    const rows = [...times(3, approved), ...times(6, () => approved({ tool: "get-dataset-items" }))];
    expect(suggestRules(cfg(), rows).map((s) => s.rule.match.tool)).toEqual(["get-dataset-items", "call-actor"]);
  });

  it("gives every suggestion a stable id", () => {
    const rows = times(3, approved);
    expect(suggestRules(cfg(), rows)[0].id).toBe(suggestRules(cfg(), [...rows].reverse())[0].id);
  });
});

describe("formatSuggestions", () => {
  it("numbers the suggestions and says how to apply one", () => {
    const text = formatSuggestions(suggestRules(cfg(), times(3, approved)));
    expect(text).toContain("1. You approved apify › call-actor 3 times");
    expect(text).toContain("saved 3 approvals and reverses none of your past answers");
    expect(text).toContain("nodgate suggest --apply");
  });

  it("explains itself when there is nothing to suggest", () => {
    expect(formatSuggestions([])).toContain("No suggestions yet");
  });
});

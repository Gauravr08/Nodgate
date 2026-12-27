import { describe, it, expect } from "vitest";
import { blockMessage, describeFlags, describeRule, explain, explainAsk, explainRecord, type Explainable } from "../src/explain.js";
import type { PolicyRule } from "../src/config/schema.js";
import type { AuditRecord } from "../src/audit/store.js";

const secretRule: PolicyRule = { match: { tool: "*", args_contain_secret: true }, action: "deny" };
const askRule: PolicyRule = { match: { server: "apify", tool: "call-actor" }, action: "approve" };

const row = (over: Partial<Explainable>): Explainable => ({
  server: "apify", tool: "search-actors", decision: "deny", reason: null,
  ruleIndex: null, rule: null, flags: [], approvalActor: null, ...over,
});

describe("describeRule", () => {
  it.each<[PolicyRule, string]>([
    [secretRule, "block any tool when the request contains a secret or a path outside the allowed folders"],
    [askRule, "ask before apify › call-actor"],
    [{ match: { server: "github" }, action: "allow" }, "allow any tool on github"],
    [{ match: { tool: "delete_*" }, action: "deny" }, "block delete_* on any server"],
    [
      { match: { server: "fs", tool: "write_file", args: { path: "~/projects/**" } }, action: "allow" },
      "allow fs › write_file when path matches ~/projects/**",
    ],
    [{ match: { server: "web", result_has_injection: true }, action: "deny" }, "block any tool on web when the reply looks like a prompt injection"],
  ])("%o -> %s", (rule, text) => {
    expect(describeRule(rule)).toBe(text);
  });
});

describe("describeFlags", () => {
  it("names flags in plain words, joined naturally, without repeats", () => {
    expect(describeFlags(["secret:aws-access-key"])).toBe("an AWS access key");
    expect(describeFlags(["secret:jwt", "path:outside-roots"])).toBe("a login token (JWT) and a file path outside the allowed folders");
    expect(describeFlags(["secret:jwt", "secret:jwt"])).toBe("a login token (JWT)");
    expect(describeFlags(["something:new"])).toBe("something:new"); // an unknown flag is shown as-is
  });
});

describe("explain", () => {
  it("a secret block says what was found and which rule blocked it", () => {
    const text = explain(row({ reason: "matched policy #0 (args phase)", ruleIndex: 0, rule: secretRule, flags: ["secret:aws-access-key"] }));
    expect(text).toBe(
      "The request contains an AWS access key, which rule 1 (block any tool when the request contains a secret or a path outside the allowed folders) blocks.",
    );
  });

  it("a plain rule match names the rule; the default says no rule matched", () => {
    const deny: PolicyRule = { match: { server: "demo", tool: "danger" }, action: "deny" };
    expect(explain(row({ server: "demo", tool: "danger", reason: "matched policy #1", ruleIndex: 1, rule: deny })))
      .toBe("Blocked by rule 2 (block demo › danger).");
    expect(explain(row({ reason: "default action" }))).toBe("No rule covers apify › search-actors, so the default applies: block it.");
    expect(explain(row({ decision: "allow", reason: "default action" }))).toContain("allow it");
  });

  it("human decisions say who decided and why they were asked", () => {
    const base = { tool: "call-actor", ruleIndex: 3, rule: askRule };
    expect(explain(row({ ...base, decision: "allow", reason: "approved by user", approvalActor: "user" })))
      .toBe("The user approved it (rule 4 (ask before apify › call-actor) asks first).");
    expect(explain(row({ ...base, reason: "denied by user", approvalActor: "user" }))).toMatch(/^The user denied it/);
    expect(explain(row({ tool: "call-actor", reason: "user did not approve", approvalActor: "timeout" })))
      .toBe("Nobody approved it in time, so it was denied (no rule covers apify › call-actor, so the default is to ask).");
  });

  it("a blocked reply makes clear the tool already ran", () => {
    const text = explain(row({ reason: "result flagged (injection:override-phrase)", flags: ["injection:override-phrase"] }));
    expect(text).toContain("The tool ran, but its reply contained text telling the model to ignore its instructions");
    expect(text).toContain("The reply was withheld.");
    expect(explain(row({ reason: "flagged result not approved (injection:zero-width)", flags: ["injection:zero-width"], approvalActor: "timeout" })))
      .toContain("nobody approved it in time");
  });

  it("an allowed call whose flagged reply was approved says so", () => {
    const allow: PolicyRule = { match: { server: "web", tool: "fetch" }, action: "allow" };
    const text = explain(row({
      server: "web", tool: "fetch", decision: "allow", reason: "matched policy #0", ruleIndex: 0, rule: allow,
      flags: ["injection:zero-width"], approvalActor: "user",
    }));
    expect(text).toBe("Allowed by rule 1 (allow web › fetch). Its reply contained text hidden with invisible characters and the user approved it.");
  });

  it("rate limits, unknown tools and old rows without a rule snapshot all read sensibly", () => {
    expect(explain(row({ reason: "rate limit exceeded" }))).toBe("The hourly call limit covering apify › search-actors has been reached.");
    expect(explain(row({ server: "unknown", tool: "nope", reason: "unknown tool nope" }))).toBe("There is no tool named nope.");
    expect(explain(row({ reason: "matched policy #4", ruleIndex: 4 }))).toBe("Blocked by rule 5.");
    expect(explain(row({ reason: "something we have never seen" }))).toBe("something we have never seen");
  });
});

describe("explainRecord", () => {
  it("reads the rule snapshot stored with the audit row, and survives a bad one", () => {
    const rec = {
      server: "apify", tool: "search-actors", decision: "deny", reason: "matched policy #0 (args phase)",
      ruleIndex: 0, ruleJson: JSON.stringify(secretRule), flags: ["secret:github-token"], approvalActor: null,
    } as AuditRecord;
    expect(explainRecord(rec)).toContain("The request contains a GitHub token, which rule 1 (block any tool");
    expect(explainRecord({ ...rec, ruleJson: "{not json" })).toContain("which rule 1 blocks");
  });
});

describe("blockMessage", () => {
  it("tells the agent what happened and where the user can change it", () => {
    const msg = blockMessage(
      row({ reason: "matched policy #0 (args phase)", ruleIndex: 0, rule: secretRule, flags: ["secret:aws-access-key"] }),
      "http://127.0.0.1:9977",
    );
    expect(msg).toMatch(/^Blocked by nodgate: The request contains an AWS access key/);
    expect(msg).toContain("The user can change this rule in the nodgate dashboard (http://127.0.0.1:9977).");
  });

  it("on a timeout, tells the agent how to get unstuck; works without a dashboard url", () => {
    const msg = blockMessage(row({ reason: "user did not approve", approvalActor: "timeout" }));
    expect(msg).toContain("Ask the user to open the nodgate dashboard to answer approval requests, then try again.");
  });

  it("does not suggest changing a rule when a person said no", () => {
    expect(blockMessage(row({ reason: "denied by user", approvalActor: "user" }), "http://x")).not.toContain("change this rule");
  });
});

describe("explainAsk", () => {
  it("says which rule asked, or that the default did", () => {
    expect(explainAsk({ server: "apify", tool: "call-actor", phase: "call", flags: [], ruleIndex: 3, rule: askRule }))
      .toBe("Asking because of rule 4 (ask before apify › call-actor).");
    expect(explainAsk({ server: "apify", tool: "call-actor", phase: "call", flags: [], ruleIndex: null, rule: null }))
      .toBe("Asking because no rule covers apify › call-actor, and the default is to ask.");
  });
  it("for a flagged reply, makes clear the tool has already run", () => {
    expect(explainAsk({ server: "web", tool: "fetch", phase: "result", flags: ["injection:zero-width"], ruleIndex: null, rule: null }))
      .toBe("The tool has already run. Its reply contains text hidden with invisible characters; approve to pass the reply on to the agent.");
  });
});

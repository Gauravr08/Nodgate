import { describe, it, expect } from "vitest";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { insertPolicyRule } from "../src/policy/writer.js";
import { loadConfig } from "../src/config/load.js";

const setup = (yaml: string) => {
  const p = path.join(mkdtempSync(path.join(tmpdir(), "nodgate-w-")), "nodgate.yaml");
  writeFileSync(p, yaml);
  return p;
};

describe("insertPolicyRule", () => {
  it("appends to existing policies preserving comments", () => {
    const p = setup(`# my config
policies:
  - match: { server: gh, tool: "get_*" }  # readonly ok
    action: allow
`);
    insertPolicyRule(p, { match: { server: "gh", tool: "delete_repo" }, action: "deny" });
    const raw = readFileSync(p, "utf8");
    expect(raw).toContain("# my config");
    expect(raw).toContain("# readonly ok");
    const cfg = loadConfig(p);
    expect(cfg.policies).toHaveLength(2);
    expect(cfg.policies[1]).toEqual({ match: { server: "gh", tool: "delete_repo" }, action: "deny" });
  });

  it("creates policies list when absent", () => {
    const p = setup("servers: {}\n");
    insertPolicyRule(p, { match: { server: "x", tool: "y" }, action: "allow" });
    expect(loadConfig(p).policies).toHaveLength(1);
  });

  it("inserts ahead of the rule at the given index, keeping that rule's comment with it", () => {
    const p = setup(`policies:
  - match: { server: gh, tool: "get_*" }
    action: allow
  - match: { server: gh }  # ask for everything else
    action: approve
`);
    insertPolicyRule(p, { match: { server: "gh", tool: "merge_pr" }, action: "allow" }, 1);
    const cfg = loadConfig(p);
    expect(cfg.policies.map((r) => r.match.tool)).toEqual(["get_*", "merge_pr", undefined]);
    expect(readFileSync(p, "utf8")).toMatch(/server: gh \}\s+# ask for everything else/);
  });

  it("appends when the index is out of range", () => {
    const p = setup("policies:\n  - match: { tool: a }\n    action: allow\n");
    insertPolicyRule(p, { match: { tool: "b" }, action: "deny" }, 9);
    expect(loadConfig(p).policies.map((r) => r.match.tool)).toEqual(["a", "b"]);
  });
});

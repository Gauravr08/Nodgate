import { readFileSync, writeFileSync } from "node:fs";
import { isSeq, parseDocument } from "yaml";
import type { PolicyRule } from "../config/schema.js";

/**
 * Adds a rule to `policies`, keeping the file's comments. `index` places it before the
 * rule currently at that position (first match wins, so position is precedence);
 * omitted or out of range, it goes at the end.
 */
export function insertPolicyRule(configPath: string, rule: PolicyRule, index?: number): void {
  const doc = parseDocument(readFileSync(configPath, "utf8"));
  const existing = doc.get("policies");
  if (isSeq(existing)) {
    const node = doc.createNode(rule);
    if (index !== undefined && index >= 0 && index < existing.items.length) existing.items.splice(index, 0, node);
    else existing.add(node);
  } else {
    doc.set("policies", doc.createNode([rule]));
  }
  writeFileSync(configPath, doc.toString());
}

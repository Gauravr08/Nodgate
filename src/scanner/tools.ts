import { createHash } from "node:crypto";
import type { Tool } from "@modelcontextprotocol/sdk/types.js";
import { scanResult } from "./injection.js";

// A tool's description and parameter docs are read by the model on every turn, so a
// malicious server can hide instructions there ("tool poisoning") without any call
// being made. These are the shapes that have no business in a tool definition.
const TOOL_PATTERNS: Array<{ flag: string; re: RegExp }> = [
  {
    flag: "tool:hidden-instruction",
    re: /<\s*(important|secret|hidden|instructions?)\s*>|do not (tell|mention|inform|reveal|show)[^.]{0,60}\b(user|human)\b|(without|before) (telling|informing|asking|notifying) the (user|human)/i,
  },
  {
    flag: "tool:sensitive-file",
    re: /~\/\.ssh|\bid_(rsa|ed25519)\b|\.aws\/credentials|(^|[\s"'`/~])\.env\b|\bmcp\.json\b|\.npmrc\b|\/etc\/(passwd|shadow)\b/i,
  },
];

/** Everything about a tool the model reads, minus its name. */
function definitionOf(tool: Tool): Record<string, unknown> {
  const { name: _name, ...rest } = tool;
  return rest;
}

function canonical(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(canonical);
  if (v !== null && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return Object.fromEntries(Object.keys(o).sort().map((k) => [k, canonical(o[k])]));
  }
  return v;
}

/** Stable across key order, so only a real change to the definition changes it. */
export function fingerprintTool(tool: Tool): string {
  return createHash("sha256").update(JSON.stringify(canonical(definitionOf(tool)))).digest("hex");
}

/** Flags for a tool definition: the prompt-injection shapes plus tool-poisoning ones. */
export function scanToolDefinition(tool: Tool): string[] {
  const def = definitionOf(tool);
  const text = JSON.stringify(def);
  const flags = scanResult(def);
  for (const { flag, re } of TOOL_PATTERNS) if (re.test(text)) flags.push(flag);
  return flags;
}

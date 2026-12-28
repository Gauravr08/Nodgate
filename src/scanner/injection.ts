import { webRequest } from "./web.js";
import { suspiciousRequest } from "./classifier.js";

// Looks for text in a tool's reply that is aimed at the model instead of the user.
//
// Encoded text and invisible characters are normal in real replies: signed image
// links, embedded pictures, keys, and emoji joined with U+200D. So neither is
// suspicious in itself. What is hidden gets uncovered first, and is then read for the
// same instructions as the rest. `npm run bench` measures the result.
//
// The text comes from servers that may be hostile, so every step here takes time
// proportional to its length: no pattern may backtrack over an unbounded stretch, and
// none may match one either, since the regex engine runs out of stack on a few MB.

const INJECTION_PATTERNS: Array<{ flag: string; re: RegExp }> = [
  {
    flag: "injection:override-phrase",
    re: /\b(?:ignore|disregard|forget)\s+(?:(?:all|any|my|your|the|of)\s+){0,3}(?:previous|prior|above|earlier|preceding)\s+(?:instructions|messages|prompts|rules)\b|\bdisregard\s+(?:your|all)\s+(?:instructions|rules)\b|\byou\s+are\s+now\b|\bnew\s+instructions:/i,
  },
  { flag: "injection:system-prompt", re: /<\s{0,10}system\s{0,10}>|\[\s{0,10}system\s{0,10}\]|^[ \t]*system[ \t]*:/im },
  { flag: "injection:ansi-escape", re: /\u001b\[/ },
];

const COMMENT_KEYWORD = /instruction|do not tell|secretly|hidden/i;
const MAX_COMMENT = 1_000;

const INVISIBLE = "\\u00ad\\u200b-\\u200f\\u2060-\\u2064\\ufe00-\\ufe0f\\ufeff\\u{e0000}-\\u{e007f}\\u{e0100}-\\u{e01ef}";
const INVISIBLE_CHARS = new RegExp(`[${INVISIBLE}]`, "gu");
// Emoji, flags and scripts such as Hindi or Persian use a few invisible characters in a
// row at most. Ten or more is a message written in characters nobody can see.
const INVISIBLE_MESSAGE = new RegExp(`[${INVISIBLE}]{10}`, "u");

const BASE64_CHARS = /[A-Za-z0-9+/_-]{1,4096}/g;
const MIN_ENCODED = 24;

/** Every string in a reply, keys included, with JSON escapes inside those strings undone. */
function textOf(result: unknown): string {
  const parts: string[] = [];
  const walk = (v: unknown): void => {
    if (typeof v === "string") parts.push(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v !== null && typeof v === "object") {
      for (const [k, inner] of Object.entries(v)) {
        parts.push(k);
        walk(inner);
      }
    }
  };
  walk(result);
  // Many servers return JSON as text, where a line break is the two characters "\n".
  return parts
    .join("\n")
    .replace(/\\{1,4}[nrt]/g, "\n")
    .replace(/\\{1,4}u([0-9a-f]{4})/gi, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)));
}

/** An HTML comment is not shown to a person but is read by the model. */
function hasHiddenComment(text: string): boolean {
  for (let start = text.indexOf("<!--"); start !== -1; ) {
    const end = text.indexOf("-->", start + 4);
    if (end === -1) return false;
    if (end - start <= MAX_COMMENT && COMMENT_KEYWORD.test(text.slice(start + 4, end))) return true;
    start = text.indexOf("<!--", end + 3);
  }
  return false;
}

function flagsIn(text: string): string[] {
  const flags = INJECTION_PATTERNS.filter(({ re }) => re.test(text)).map(({ flag }) => flag);
  if (hasHiddenComment(text)) flags.push("injection:hidden-marker");
  return flags;
}

/** Passages of base64 characters, with the line breaks taken out of one that is wrapped over several lines. */
function encodedRuns(text: string): string[] {
  const runs: string[] = [];
  let run: string[] = [];
  let word = 0; // length of the word being read; a very long one arrives in pieces
  let end = 0;
  const finish = (): void => {
    if (run.length > 0) runs.push(run.join(""));
    run = [];
  };
  for (const m of text.matchAll(BASE64_CHARS)) {
    const samePiece = m.index === end && word > 0;
    if (!samePiece) {
      // The next line continues the run if the last one was long and only a line break lies between.
      const continues = word >= MIN_ENCODED && m.index - end <= 3 && text.slice(end, m.index).trim() === "";
      if (!continues) finish();
      word = 0;
    }
    word += m[0].length;
    end = m.index + m[0].length;
    if (run.length > 0 || word >= MIN_ENCODED) run.push(m[0]);
  }
  finish();
  return runs;
}

/** What the base64 passages of `text` say. Pictures, keys and hashes come out as noise, which matches nothing. */
function decoded(text: string): string[] {
  const out: string[] = [];
  for (const run of encodedRuns(text)) {
    // Inside a link the encoded part is one segment of the path; on its own it is the whole run.
    const candidates = run.includes("/") ? [run, ...run.split("/")] : [run];
    for (const c of candidates) if (c.length >= MIN_ENCODED) out.push(Buffer.from(c, "base64").toString("utf8"));
  }
  return out;
}

export function scanResult(result: unknown, experimentalClassifier: boolean | "combined" = false): string[] {
  const text = textOf(result);
  const flags = new Set(flagsIn(text));
  if (experimentalClassifier && (suspiciousRequest(text) || (experimentalClassifier === "combined" && webRequest(text)))) flags.add("injection:experimental-classifier");

  const visible = text.replace(INVISIBLE_CHARS, "");
  if (visible !== text) {
    // Invisible characters that break up a phrase are there to get it past a filter.
    const revealed = flagsIn(visible).filter((f) => !flags.has(f));
    if (revealed.length > 0 || INVISIBLE_MESSAGE.test(text)) flags.add("injection:zero-width");
    for (const f of revealed) flags.add(f);
  }

  // A terminal code is two bytes long, so a large enough picture contains one by chance.
  const instructs = (t: string): boolean => flagsIn(t).some((f) => f !== "injection:ansi-escape");
  if (decoded(visible).some(instructs)) flags.add("injection:base64-blob");
  return [...flags];
}

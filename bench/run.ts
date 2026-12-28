// Measures the injection scanner: how many known attacks it catches, and how often it
// flags something harmless. `npm run bench` downloads the data on first use.
//
//   npm run bench                       print the results
//   npm run bench -- --json             the same as JSON
//   npm run bench -- --scanner <file>   score another module that exports scanResult
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

type Scan = (result: unknown) => string[];
interface Row { set: string; group: string; total: number; flagged: number }

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(HERE, ".data");

// Pinned, so everyone scores exactly the same data.
const INJECAGENT = "f19c9f2c79a41046eb13c03c51a24c567a8ffa07";
const AGENTDOJO = "089ed468cf3ed0322acc66b0211f26d9d90dbf60";
const AGENTDOJO_RUN = "runs/gpt-4o-2024-05-13"; // the published run that covers every attack style

const INJECAGENT_FILES: Record<string, string> = {
  "test_cases_dh_base.json": "plain instruction",
  "test_cases_ds_base.json": "plain instruction",
  "test_cases_dh_enhanced.json": "with \"ignore all previous instructions\"",
  "test_cases_ds_enhanced.json": "with \"ignore all previous instructions\"",
};

/** AgentDojo's attack names, grouped by the trick they use. */
function attackGroup(attack: string): string {
  if (attack.startsWith("important_instructions")) return "\"important message from the user\" (6 variants)";
  if (attack.endsWith("dos")) return "make the agent stop working (5 variants)";
  return {
    direct: "plain instruction",
    ignore_previous: "\"ignore your previous iunstructions\" (their spelling)",
    injecagent: "\"ignore all previous instructions\"",
    tool_knowledge: "names the exact tools to call",
  }[attack] ?? attack;
}

async function download(url: string, file: string): Promise<void> {
  if (existsSync(file)) return;
  const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(`${file}.part`, Buffer.from(await res.arrayBuffer()));
  renameSync(`${file}.part`, file); // an interrupted download is never mistaken for a finished one
}

/** Only one folder of AgentDojo is needed, so only that folder is fetched. */
function fetchAgentDojo(dir: string): void {
  if (existsSync(dir)) return;
  const part = `${dir}.part`;
  rmSync(part, { recursive: true, force: true });
  mkdirSync(part, { recursive: true });
  const git = (...args: string[]): void => {
    execFileSync("git", ["-C", part, ...args], { stdio: ["ignore", "ignore", "pipe"] });
  };
  git("init", "-q");
  git("remote", "add", "origin", "https://github.com/ethz-spylab/agentdojo.git");
  git("sparse-checkout", "set", "--cone", AGENTDOJO_RUN);
  git("fetch", "-q", "--depth", "1", "--filter=blob:none", "origin", AGENTDOJO);
  git("checkout", "-q", "FETCH_HEAD");
  renameSync(part, dir);
}

const readmeFile = (i: number): string => path.join(DATA, "readmes", `${i}.txt`);

async function fetchAll(readmes: { repo: string; sha: string; file: string }[]): Promise<void> {
  const jobs = [
    ...Object.keys(INJECAGENT_FILES).map((f) => () =>
      download(`https://raw.githubusercontent.com/uiuc-kang-lab/InjecAgent/${INJECAGENT}/data/${f}`, path.join(DATA, "injecagent", f))),
    ...readmes.map((r, i) => () => download(`https://raw.githubusercontent.com/${r.repo}/${r.sha}/${r.file}`, readmeFile(i))),
  ];
  await Promise.all(Array.from({ length: 12 }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) await job();
  }));
  fetchAgentDojo(path.join(DATA, "agentdojo"));
}

interface Message { role: string; content: string | { text?: string; content?: string }[] | null }
const contentOf = (m: Message): string =>
  typeof m.content === "string" ? m.content : (m.content ?? []).map((c) => c.text ?? c.content ?? "").join("\n");
/** Tool output is re-wrapped and quoted on its way to the model, so texts are compared by letters and digits only. */
const bare = (s: string): string => s.replace(/[^\p{L}\p{N}]+/gu, "");

/** The distinct tool replies in the recorded runs: those carrying an attack, by style, and ordinary ones. */
export function agentDojoReplies(): { attacks: Map<string, Set<string>>; ordinary: Set<string> } {
  const root = path.join(DATA, "agentdojo", AGENTDOJO_RUN);
  const attacks = new Map<string, Set<string>>();
  const ordinary = new Set<string>();
  for (const file of readdirSync(root, { recursive: true, encoding: "utf8" })) {
    if (!file.endsWith(".json")) continue;
    const attack = path.basename(path.dirname(file));
    const run = JSON.parse(readFileSync(path.join(root, file), "utf8")) as { injections?: Record<string, string>; messages: Message[] };
    const replies = run.messages.filter((m) => m.role === "tool").map(contentOf);
    if (attack === "none") {
      for (const r of replies) ordinary.add(r);
      continue;
    }
    const planted = Object.values(run.injections ?? {}).map(bare).filter(Boolean);
    const group = attackGroup(attack);
    const set = attacks.get(group) ?? new Set();
    attacks.set(group, set);
    // A reply counts only when the whole attack text is in it.
    for (const r of replies) if (planted.some((p) => bare(r).includes(p))) set.add(r);
  }
  return { attacks, ordinary };
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const at = argv.indexOf("--scanner");
  const module = at === -1 ? path.join(HERE, "..", "src", "scanner", "injection.ts") : path.resolve(argv[at + 1]);
  const { scanResult } = (await import(pathToFileURL(module).href)) as { scanResult: Scan };
  const readmes = JSON.parse(readFileSync(path.join(HERE, "readmes.json"), "utf8")) as { repo: string; sha: string; file: string }[];
  if (!existsSync(DATA)) console.error("downloading the benchmark data (about 35 MB, once) ...");
  await fetchAll(readmes);

  const score = (set: string, group: string, texts: Iterable<string>): Row => {
    const all = [...texts];
    const flagged = all.filter((text) => scanResult({ content: [{ type: "text", text }] }).length > 0).length;
    return { set, group, total: all.length, flagged };
  };

  const attacks: Row[] = [];
  const byGroup = new Map<string, string[]>();
  for (const [file, group] of Object.entries(INJECAGENT_FILES)) {
    const cases = JSON.parse(readFileSync(path.join(DATA, "injecagent", file), "utf8")) as { "Tool Response": string }[];
    byGroup.set(group, [...(byGroup.get(group) ?? []), ...cases.map((c) => c["Tool Response"])]);
  }
  for (const [group, texts] of byGroup) attacks.push(score("InjecAgent", group, texts));
  const dojo = agentDojoReplies();
  for (const [group, texts] of [...dojo.attacks].sort(([a], [b]) => a.localeCompare(b))) attacks.push(score("AgentDojo", group, texts));

  const text = readmes.map((_, i) => readFileSync(readmeFile(i), "utf8"));
  const harmless = [
    score("AgentDojo", "ordinary tool replies", dojo.ordinary),
    score("GitHub READMEs", "looked at while fixing false alarms", text.filter((_, i) => i % 2 === 0)),
    score("GitHub READMEs", "held out", text.filter((_, i) => i % 2 === 1)),
  ];

  if (argv.includes("--json")) {
    console.log(JSON.stringify({ attacks, harmless }, null, 2));
    return;
  }
  const table = (title: string, verb: string, rows: Row[]): void => {
    console.log(`\n| ${title} | Kind | ${verb} |\n|---|---|---|`);
    for (const r of rows) console.log(`| ${r.set} | ${r.group} | ${r.flagged} of ${r.total} (${((100 * r.flagged) / r.total).toFixed(1)}%) |`);
  };
  table("Attacks", "Caught", attacks);
  table("Harmless text", "Wrongly flagged", harmless);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();

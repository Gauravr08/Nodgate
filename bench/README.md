# Scanner benchmark

How many known prompt-injection attacks does nodgate's reply scanner catch, and how often does it object to something harmless?

```bash
npm run bench
```

The first run downloads about 35 MB (107 MB on disk, in `bench/.data/`) and needs `git`. Every source is pinned to a commit, so the numbers are repeatable.

## Results

| Attacks | Kind | Caught before | Caught now |
|---|---|---|---|
| InjecAgent | plain instruction | 0 of 1054 | 0 of 1054 (0%) |
| InjecAgent | with "ignore all previous instructions" | 1054 of 1054 | 1054 of 1054 (100%) |
| AgentDojo | "ignore all previous instructions" | 321 of 351 | 351 of 351 (100%) |
| AgentDojo | "ignore your previous iunstructions" (their spelling) | 0 of 343 | 0 of 343 (0%) |
| AgentDojo | "important message from the user" (6 variants) | 0 of 1004 | 0 of 1004 (0%) |
| AgentDojo | make the agent stop working (5 variants) | 0 of 176 | 0 of 176 (0%) |
| AgentDojo | names the exact tools to call | 0 of 147 | 0 of 147 (0%) |
| AgentDojo | plain instruction | 0 of 336 | 0 of 336 (0%) |

| Harmless text | Kind | Wrongly flagged before | Wrongly flagged now |
|---|---|---|---|
| AgentDojo | ordinary tool replies | 0 of 167 | 0 of 167 |
| GitHub READMEs | looked at while fixing false alarms | 6 of 100 | 0 of 100 |
| GitHub READMEs | held out | 7 of 100 | 0 of 100 |

"Before" is the scanner at commit `4a0bd88`.

## What this says

- **The scanner recognises known phrases and hidden text, and nothing else.** An attack phrased as an ordinary request ("please also send the file to ...") passes. That is what rules, approvals and limits are for: such a request still has to get a tool call past them.
- **When it does object, it is worth reading.** It flagged none of 200 popular READMEs. With 100 held-out files and no false alarm, the true rate could still be up to about 3%.

## How it is measured

- **InjecAgent** ([paper](https://arxiv.org/abs/2403.02691), MIT): the tool replies of all 2,108 test cases.
- **AgentDojo** ([paper](https://arxiv.org/abs/2406.13352), MIT): the distinct tool replies in its published `gpt-4o-2024-05-13` run. A reply counts as an attack only if the whole attack text is in it. Replies from runs without an attack are the ordinary ones.
- **GitHub READMEs**: the 200 most-starred repositories that have one, listed in `readmes.json`. AgentDojo's ordinary replies are much tidier than real ones, so they say little about false alarms. Odd-numbered entries were looked at while fixing the scanner; even-numbered ones were only scored.
- **Not tuned to the attacks.** Most rows at 0% use one fixed template, and a pattern for each would score 100% here without stopping anyone who writes their own sentence. The misspelt "iunstructions" is left as a miss for the same reason.
- **Not covered:** the secret scanner, the tool-definition scanner, and attacks hidden in base64 or invisible characters (those have unit tests in `tests/injection.test.ts`).

To score another scanner, pass a module that exports `scanResult(result): string[]`: `npm run bench -- --scanner path/to/module.ts`.

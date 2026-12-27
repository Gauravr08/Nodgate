# nodgate — How It Works (every file, every folder)

This document walks the whole codebase top to bottom: what each folder is for,
what each file does, how a single tool call flows through the system, and how the
pieces connect. Read it once and you can navigate the repo without guessing.

If you want the "why" and the product pitch, see `README.md`. If you want the
formal design decisions, see `docs/superpowers/specs/`. This file is the map of
the *code*.

---

## 1. The one-paragraph mental model

nodgate is a **Node.js gateway process** that sits in the middle of the road
between an AI agent (Claude Code, Cursor, Claude Desktop…) and every **MCP
server** that agent uses. The agent is configured to talk to exactly one MCP
server: nodgate. nodgate connects to the *real* MCP servers behind it — local ones
as child processes, remote ones over HTTP — and forwards tool calls, resource
reads and prompts, but only after each passes through a **pipeline**: scan the
arguments → check policy → maybe pause to ask the human → forward to the real
server → scan the result → write to an audit log. Before the agent even sees a
tool, its **definition** is vetted too. A small web dashboard on `127.0.0.1`
shows pending approvals, tool alerts, suggested rules and the audit trail, and
edits the policy.

The gateway can serve **several clients at once**. In shared mode (what
`nodgate connect` sets up) each client launches a tiny *bridge* that relays its
stdio to one background gateway over localhost HTTP; in private mode
(`nodgate start`) one client talks to its own gateway over stdio. Either way each
client gets its own *session* on the same pipeline.

Everything else in the repo is one of those pipeline stages, the plumbing that
wires them together, or tests.

```
        ┌─────────────────────────── nodgate process ───────────────────────────┐
Agent ──┤ sessions (MCP servers) →  GATEWAY PIPELINE  →  downstream manager ─────┤──→ real MCP servers
(stdio, │        ↑                     │  │  │  │                                 │   (child procs / HTTP)
or a    │   tool guard        scanner  policy approval audit                      │
bridge  │                              │      ↕ asks in the client (elicitation)  │
to /mcp)│                        dashboard (127.0.0.1 http + SSE) ← or you click  │
        └───────────────────────────────────────────────────────────────────────┘

Claude Code's own tools (Bash, Write…) ──→ `nodgate hook` (a short-lived process
per call: same rules, same audit log, no gateway involved)
```

---

## 2. Top-level files

| File | What it is |
|------|-----------|
| `package.json` | Project manifest. Scripts: `build` (tsc), `test` (vitest, e2e excluded), `test:e2e` (real spawned-process test), `dev` (run CLI via tsx). `bin.nodgate` → `dist/cli/index.js`. Node ≥ 22.13 (for the built-in `node:sqlite`), ESM (`"type": "module"`). `files` limits the published package to `dist/`, the README and the license; `prepack` builds. No native dependencies. |
| `tsconfig.json` | TypeScript config. `strict: true`, `module: NodeNext` (so relative imports inside `src/` end in `.js`), compiles `src/` → `dist/`. |
| `vitest.config.ts` | Test runner config. Includes `tests/**/*.test.ts`; **excludes `tests/e2e/**` unless `E2E=1`** is set (so the normal `npm test` stays fast and the real-process test only runs on demand). |
| `.gitignore` | Ignores `node_modules/`, `dist/`, `*.tsbuildinfo`. |
| `LICENSE` | MIT. |
| `README.md` | User-facing: quickstart, policy cookbook, honest threat model, commands table. |
| `ARCHITECTURE.md` | This file. |

---

## 3. `src/` — the implementation

Each subfolder is one responsibility, and files are deliberately small so each
one holds a single idea. The one exception is `dashboard/ui.ts`, which is the
whole browser page in a single string.

### 3.1 `src/config/` — reading `nodgate.yaml`

The single source of truth for nodgate's behavior is one YAML file. This folder
turns that file into validated, typed objects.

- **`schema.ts`** — Zod schemas + TypeScript types for the whole config:
  `NodgateConfig`, `ServerConfig`, `PolicyRule`, `LimitRule`, `Match`, and the
  `Action = "allow" | "deny" | "approve"` union. Every field's default lives here
  (e.g. `defaults.action` = `"approve"`, `dashboard.port` = `9977`,
  `approval_timeout_ms` = `120000`, `audit.retention_days` = `30`,
  `scanner.tool_definitions` = `"warn"`).
  A `ServerConfig` is either a local process (`command`, `args`, `env`) or a
  remote server (`url`, `headers`), plus an optional `timeout_ms`; exactly one of
  `command` / `url` must be set. It is one flat object rather than a union so a
  bad entry is reported against a named key.
- **`load.ts`** — `loadConfig(path)` reads the YAML, parses it, validates
  it against the schema, and throws a readable `ConfigError` on any problem
  (YAML syntax error with line/column, schema violation naming the bad path, or
  an unset environment variable). Also exports two helpers reused everywhere:
  `expandEnv(s)` (substitutes `${VAR}` from the environment; applied to a server's
  `env` values, `url` and `headers`) and `expandHome(p)` (expands a leading `~`).
  `parseConfigText(raw, label)` is the YAML-parse + schema-validate + expansion
  step, split out of `loadConfig` so the dashboard can validate *unsaved* text
  with identical errors. Both take `{ resolveServerEnv: false }` to skip the
  server `${VAR}` substitution; `export` and `simulate` use it, so they run in a
  shell that does not have the servers' tokens set.

### 3.1b `src/paths.ts` — shared path normalization

One place that decides what "the same path" means, used by both the matcher and
the scanner. `normalizePath(p, caseInsensitive)` expands `~`, converts
backslashes, and — for absolute paths only — collapses `.`/`..`/duplicate slashes
(the drive prefix is split off first so `..` can never climb above `C:/` or `/`),
then lowercases only when `caseInsensitive` (default: Windows). This closes the
case-change and `allowed/../private` bypasses of `args` deny rules and
`allowed_roots`. Also exports `looksLikeAbsolutePath` (length/newline-capped, for
the scanner) and `isAbsolutePathLike` (no cap, for matching — a cap would be a
bypass).

### 3.2 `src/policy/` — the decision engine

Given a tool call, decide `allow` / `deny` / `approve`. Pure logic, no I/O — which
is why it's the most heavily unit-tested part.

- **`matcher.ts`** — the two matching primitives.
  `globMatch(pattern, value)` (glob match, with `"*"` short-circuiting to "match
  anything") and `argsMatch(patternObj, args)` (matches dot-path keys into the
  call's arguments — string values are glob-matched after path normalization,
  everything else is exact equality). Built on the `picomatch` library.
- **`engine.ts`** — the rulebook evaluator.
  - `decideCall(cfg, input)` → `Decision` — **the** verdict on a call before it
    is forwarded: first match wins, then a deny rule on secret/path flags
    overrides an earlier allow (never downgrades a deny).
  - `decideResult(cfg, input)` → `Decision | null` — the verdict on a returned
    result given its injection flags: `deny` or `approve` (the default when
    flagged), or `null` when the result may pass.
  The gateway and `simulate` both decide through these two functions, so a
  preview cannot drift from what the live gateway does. They are built from three
  lower-level functions that are also exported: `evaluate` (first match wins,
  else `defaults.action`), `evaluateArgsPhase` (only rules with
  `args_contain_secret`) and `evaluateResultPhase` (only rules with
  `result_has_injection`).
  A `Decision` is `{ action, ruleIndex, rule, reason }` — `rule` is the matched
  rule itself, captured at decision time because an index goes stale when rules
  are reordered; `reason` is what the user sees in a `Blocked by nodgate: …`
  message.
- **`writer.ts`** — `insertPolicyRule(configPath, rule, index?)`. Adds a rule to
  `policies` in `nodgate.yaml`, **preserving your comments** (uses the `yaml`
  library's Document API, not a dumb re-serialize). With an `index` the rule goes
  before the rule at that position; otherwise at the end. Used by the "Always
  allow / Always deny" buttons.
- **`rules-doc.ts`** — the bridge between the dashboard's Simple editor and the
  YAML file. `rulesFromText(text)` extracts the editable part of a config as JSON
  (`EditableRules`: `defaults`, `policies`, `limits`, `allowed_roots`);
  `applyRulesToText(currentText, rules)` validates that JSON and merges it back
  into the YAML document, leaving `servers`, `audit`, `dashboard` and comments in
  untouched sections alone, and following the file's existing flow style.

### 3.3 `src/scanner/` — the sniffers

Heuristic detectors. Honest about being heuristics (see the README threat model).

- **`secrets.ts`** — scans **outbound** arguments. `scanArgs(args, opts)`
  returns a list of flags: `secret:aws-access-key`, `secret:github-token` (classic
  and fine-grained `github_pat_`), `secret:private-key`, `secret:jwt`,
  `secret:slack-token`, `secret:high-entropy` (via a Shannon-entropy check), and
  `path:outside-roots` (absolute paths outside the configured
  `scanner.allowed_roots`). If the args can't even be JSON-serialized it fails
  **closed** with `secret:unserializable`. Also exports `SECRET_PATTERNS` (reused
  by the audit log for redaction) and `shannonEntropy`.
- **`injection.ts`** — scans **inbound** results. `scanResult(result)`
  returns `injection:*` flags for known prompt-injection shapes: override phrases
  ("ignore previous instructions"), system-prompt-looking text, hidden HTML
  comment instructions, ANSI escapes. Base64 and invisible characters are common in
  harmless replies (pictures, signed links, emoji), so they are not flagged for
  being there: base64 is decoded and invisible characters are removed, and what
  that uncovers is checked for the same shapes. Ten invisible characters in a row
  are flagged as a hidden message. Every step is linear in the size of the reply
  and avoids unbounded regex matches, because the text can be hostile or many MB.
  `bench/run.ts` (`npm run bench`) scores it on InjecAgent, AgentDojo and 200
  READMEs; results are in `bench/README.md`.
- **`tools.ts`** — scans **tool definitions**. `scanToolDefinition(tool)` runs the
  injection patterns over the description and parameter docs and adds two
  tool-poisoning ones: `tool:hidden-instruction` (`<IMPORTANT>`-style tags, "do
  not tell the user") and `tool:sensitive-file` (references to `~/.ssh`,
  `.aws/credentials`, `mcp.json`, …). `fingerprintTool(tool)` is a sha256 of the
  definition that is stable across key order.
- **`index.ts`** — barrel that re-exports the above so the gateway imports from
  one place.

### 3.3b `src/toolguard.ts` — vetting tools before the agent sees them

`ToolGuard` is trust-on-first-use for tool definitions. `inspect(server, tools)`
is called with each server's tool list and returns the tools the agent may see:

- a definition matching its pinned fingerprint passes;
- a never-seen, unflagged definition is **pinned** and passes;
- a never-trusted definition that is flagged (`suspicious`), or one that differs
  from its pin (`changed`), becomes a `ToolAlert`. In mode `warn` the tool still
  passes; in `block` it is withheld, so the agent never reads the description.

`trust(server, tool)` pins the version behind an open alert. The guard emits one
`"alert"` event per bad version (not per refresh). Pins live in the `tool_pins`
table of the audit database, so they survive restarts. The mode is read from the
live config (`scanner.tool_definitions`: `off` / `warn` / `block`).

### 3.3c `src/explain.ts` — saying why, in plain English

The audit `reason` is a short stable code (`matched policy #2`,
`rate limit exceeded`). This module turns a decision — that code plus the rule
and the scanner flags — into sentences people can read:

- `describeRule(rule)` → "block any tool when the request contains a secret…",
  "ask before apify › call-actor"; `describeFlags(flags)` → "an AWS access key".
- `explain(r)` / `explainRecord(auditRow)` → why a call ended the way it did. The
  dashboard's **Why** column is this text.
- `blockMessage(r, dashboardUrl)` → what the agent is told when a call is
  blocked: the explanation plus what the user can do (change the rule, open the
  dashboard to approve, wait out a limit). A blocked *reply* says the tool
  already ran.
- `explainAsk(...)` → the line on an approval card saying why nodgate is asking.

Rules are numbered from 1 in this text, like the Simple editor's rule cards.

### 3.4 `src/audit/` — the notebook

- **`store.ts`** — `AuditStore`, a thin wrapper over a SQLite database (Node's
  built-in `node:sqlite`, so there is nothing to compile on install) at
  `~/.nodgate/audit.db`. It opens in WAL mode with a busy timeout, because the
  gateway and short-lived `nodgate hook` processes write to the same file. One row per tool call: timestamp,
  server, tool, redacted args, decision, matched rule (`rule_index` and
  `rule_json`, the rule as it was when it decided), the decision `reason`,
  scanner flags, whether it was forwarded, approval actor + latency, result size,
  duration, error.
  Methods: `insert`, `query(filter)` (newest-first, used by the dashboard and
  `nodgate export`), `countForwardedSince` / `forwardedToolsSince` (used for rate
  limiting), `toolPin` / `pinTool` (the tool guard's pins), `purgeOlderThan`
  (retention), `close`. `redactSecrets(text)` replaces any `SECRET_PATTERNS` match
  with `[REDACTED:<flag>]` **before** anything is written — secrets never hit disk
  in cleartext (pattern-matched ones, at least).
  It also stores `policy_decision`: the policy verdict before rate limiting and
  human input (`null` if policy never ran), used by `simulate`.
  The constructor runs a backward-compatible `migrate()` that `ALTER TABLE`s in
  the `reason`, `policy_decision` and `rule_json` columns when opening an
  `audit.db` written by an older version, so existing databases keep working
  without a manual rebuild.

### 3.5 `src/approval/` — the human gate

- **`manager.ts`** — `ApprovalManager` (an `EventEmitter`). When the
  pipeline needs a human, it calls `open(...)`, which returns the pending record
  and a Promise that stays unresolved until someone decides (in the dashboard or
  in the client) or the timeout fires.
  - `open(input)` → emits a `"pending"` event (the dashboard and the OS-toast
    both listen), returns `{ record, outcome }`. `request(input)` is the same
    without the record.
  - `resolve(id, action)` — called by the dashboard when you click; `action` is
    `approve` / `deny` / `always_allow` / `always_deny`. Emits `"resolved"`.
  - Timeout → resolves to `{ approved: false, actor: "timeout" }` (fails **closed**,
    "user did not approve"). Never rejects.
  - `list()` — the pending queue the dashboard reads.

### 3.6 `src/downstream/` — the real MCP servers

- **`manager.ts`** — `DownstreamManager` (an `EventEmitter`). Reads the
  `servers:` block and connects to each real MCP server with the official MCP SDK
  `Client`: a `command` server is spawned as a **stdio child process**
  (`StdioClientTransport`), a `url` server is reached over **Streamable HTTP**
  (`StreamableHTTPClientTransport`, sending the configured `headers`). Tracks
  state per server (`starting` / `running` / `degraded` / `stopped`),
  **auto-restarts on crash** with exponential backoff (max 3), and re-emits
  `toolsChanged` when a downstream server's tool list changes (and
  `resourcesChanged` / `promptsChanged` likewise). `listTools(name)` and
  `callTool(name, tool, args)` are how the gateway reaches the real servers;
  `offers(name, "resources" | "prompts")`, `listResources`,
  `listResourceTemplates`, `readResource`, `listPrompts` and `getPrompt` do the
  same for the other two kinds of thing a server can offer. A `url` server that
  has a stored login (or an `oauth:` block) connects through `FileOAuthProvider`
  from `src/oauth.ts`; a refused connection logs a pointer to `nodgate login`.
  `callTool` waits `timeout_ms` (default `DEFAULT_TOOL_TIMEOUT_MS`, 10 minutes —
  the SDK's own default of 60 s is too short for real tools). If a server won't
  start, or keeps crashing, it goes `degraded` and its tools are withdrawn — **the
  other servers are unaffected**. `problem(name)` says why (`login` or `failed`),
  and the gateway turns that into a stand-in tool named `<server>_not_connected`
  so the agent can tell the user. While a `url` server is degraded, its login file
  is checked every second; a token it has not failed with yet makes it reconnect,
  which is how `nodgate login` takes effect without a restart.

### 3.7 `src/registry.ts` — the tool phone book

- `ToolRegistry` — aggregates every downstream server's tools into one list the
  agent sees. Keeps original tool names when they're unique; when two servers both
  expose a tool with the same name, **both** get prefixed `serverName__toolName`
  so there's no ambiguity. `resolve(exposedName)` maps the name the agent used
  back to `{ server, originalTool }` so the gateway knows where to route the call.
  On a duplicate exposed name it keeps the first and warns (deterministic, never
  silently drops). `catalog()` lists server → tool names for the dashboard's
  Simple editor.

### 3.8 `src/gateway.ts` — the pipeline (the heart)

This is where everything meets. `Gateway.createSession()` makes one MCP `Server`
per connected client (the *frontend* that client talks to); all sessions share
the registry, the rules, the approvals and the audit log, and a change in the
tool list is announced to every one. Each session wires the request handlers:

- `ListToolsRequestSchema` → returns `registry.list()`. The registry is filled by
  `refreshTools()`, which passes each server's tools through the `ToolGuard`
  first. `trustTool(server, tool)` accepts an alerted tool and refreshes.
- `CallToolRequestSchema` → runs **`callTool(name, args)`**, the pipeline:

  1. **Resolve** the exposed tool name to a real `{ server, tool }` (unknown →
     `deny`, "unknown tool", audited).
  2. **Scan args** → `scanArgs` produces flags.
  3. **Decide** → `decideCall(...)`: the first matching rule, with a secret/path
     deny rule overriding an earlier allow.
  4. **Rate limit** → if the call could still be forwarded (verdict `allow` *or*
     `approve`) and would exceed a configured `max_calls_per_hour` (glob-aware,
     aggregated across matching tools), convert to `deny` — before asking anyone.
  5. **Approval** → if the decision is `approve`, `ask(...)` opens an approval and
     waits until you answer (in the client or the dashboard) or it times out. "Always" choices persist a rule (see
     below).
  6. **Forward** → `downstream.callTool(...)` (only now is the call marked
     `forwarded: true` in the audit record).
  7. **Scan result** → `scanResult`, then `decideResult(...)` may block it or
     escalate to a second approval.
  8. **Audit** → write the row. Return the result — or a `Blocked by nodgate: …`
     error (worded by `blockMessage`) if any stage denied.
  The whole thing is wrapped so **any thrown error fails closed** (denies +
  audits). A downstream *tool* failing (not nodgate's fault) is reported distinctly
  as `Tool call failed: …` with `decision: allow, forwarded: true`, so the audit
  trail stays honest about who decided what.

**Asking in the client** (`ask`). When the client that made the call supports MCP
*elicitation* and `approval_in_client` is on, the question is also sent to that
client as an `elicitation/create` request with four choices (Allow once / Deny /
Always allow / Always deny), on the same response stream as the call it belongs
to. The dashboard card stays open at the same time: whichever answers first
wins, and the other is withdrawn. A client that declines counts as a denial; one
that dismisses the question leaves it to the dashboard.

**Resources and prompts** run through the same `run(op, …)` pipeline as tools,
as the pseudo-tools `resources/read` and `prompts/get` (`RESOURCE_READ`,
`PROMPT_GET`). Their default is `allow` rather than the config's default action,
since they are reads; their contents are scanned like any tool result. A
resource URI is routed to the server that listed it (or whose template it
matches); prompt names are prefixed `server__name` when two servers collide.

**Where an "always" rule goes** (`persistAlways`). First match wins, so position
is precedence. If a rule asked, the new rule is inserted just ahead of it and
inherits its other conditions (e.g. an `args` path), so it answers exactly the
calls that rule would have asked about and cannot shadow a later rule. If the
default asked (nothing matched), it is appended. A choice made on a *flagged
result* gets `result_has_injection: true`, because the result phase ignores rules
without that condition.

### 3.9 `src/simulate.ts` — dry-run against your history

`simulate(cfg, records)` replays **recorded audit rows** against a **proposed**
config and reports which past calls would change decision. `redecide` calls the
same `decideCall` / `decideResult` the gateway uses, so the preview matches what
the live gateway would decide. Rate limits and human clicks are **not** replayed;
an escalation to `approve` is reported as its own outcome.

It compares **policy verdict to policy verdict**, not final outcome. The audit
`decision` column is the outcome *after* rate limiting and human clicks, so a call
the user approved is stored as `allow`. `historicalPolicyDecision(r)` returns the
verdict the policy gave at the time: the `policy_decision` column when present,
otherwise it is inferred from the `reason` for older rows (human-decided → `approve`,
`rate limit exceeded` → `allow`). Rows that never reached policy (unknown tool,
internal error) are counted as `skipped`. Replaying an unchanged policy therefore
reports zero changes — `tests/gateway.test.ts` proves this with a round-trip test.

Each compared row is bucketed by its new verdict: `unchanged`, `nowDenied`,
`nowAllowed`, `nowPrompt` (would now need approval). `approximate` counts rows whose
stored args were redacted while the proposed policy has `match.args` rules (the
replay may not match the original exactly). Each changed call is added to
`changes` as `{ server, tool, from, to, reason, ruleIndex }`, so the new rule that
caused it is named. `formatSimulation(result)` renders the human-readable report
that `nodgate simulate` prints; `--json` emits the raw `SimResult` instead.

### 3.10 `src/dashboard/` — the localhost UI

- **`server.ts`** — `startDashboard(deps, port)`. A plain Node `http`
  server **bound to `127.0.0.1` only** (never network-exposed), with an
  anti-DNS-rebinding **Host-header guard** (rejects non-loopback Host). Routes:
  `GET /` (the page), `GET /api/health`, `GET /api/pending`, `POST /api/pending/:id`
  (approve/deny), `GET /api/audit` (filterable; each row carries a plain-English
  `why` from `explainRecord`), `GET /api/tools/alerts` and
  `POST /api/tools/trust` (the tool guard), `GET /api/events` (Server-Sent Events
  stream that pushes `pending`/`resolved`/`warning` live),
  `GET /api/suggestions` and `POST /api/suggestions/apply` (rule suggestions from
  `src/suggest.ts`). When the gateway is shared it also hands `/mcp` to the HTTP
  frontend (`deps.mcp`), which does its own authentication.
  Auto-increments the port if the preferred one is busy. `close()` tears down
  listeners and open SSE connections.
  With `deps.configPath` set (the CLI always sets it) it also serves the Policy
  editor: `GET /api/policy` (`{yaml, hash, rules, catalog}` — `hash` is the sha256
  of the file text, `rules` the Simple-mode JSON, `catalog` the known
  servers/tools), `POST /api/policy/preview` (run `simulate()` over the last 5000
  audit rows), `POST /api/policy/render` (Simple-mode rules → YAML) and
  `/api/policy/parse` (YAML → rules) for switching modes, and
  `POST /api/policy/apply`. Preview and apply accept either `{yaml}` or `{rules}`.
  Apply returns 409 if `hash` is stale, and 400 if the YAML is invalid or if
  `servers`, `audit`, `dashboard` or `approval_timeout_ms` differ from the file on
  disk — a page must never change which commands nodgate spawns. It writes the
  file **in place** (not tmp + rename: `fs.watch` follows the inode on
  Linux/macOS, so a rename would silently stop hot-reload), and the existing
  `watchPolicies` picks the change up.
  **CSRF guard on every POST route:** `content-type` must be `application/json`
  (forces a CORS preflight for cross-origin pages) and, if an `Origin` header is
  present, it must be `http://127.0.0.1:<port>` or `http://localhost:<port>`;
  otherwise 403. Request bodies are capped at 1 MB (413).
- **`ui.ts`** — `DASHBOARD_HTML`, the entire single-page UI as one
  self-contained string (no external CSS/JS/CDN; because it is a template
  literal, the script inside avoids backticks, `${` and backslashes). Vanilla JS.
  The **Live** tab renders tool alerts (description, flags, "Trust this version"),
  suggested rules (**Add rule** / **Not now**), the pending cards (Approve / Deny / Always allow / Always deny) and the audit
  table, whose **Why** column shows each call's decision reason and whose detail
  row shows the rule that decided. The **Policy** tab has two editors — **Simple**
  (rule cards in plain language: Allow / Ask me / Block) and **YAML** — sharing
  one Edit → Preview → Apply flow; Apply stays disabled until the *current*
  content has been previewed. A dismissible banner surfaces SSE `warning` events
  (a broken manual edit, a new tool alert). Refreshes on SSE events and every 5s.
  **All untrusted values are HTML-escaped** before insertion (a malicious tool
  arg or description can't run script in your dashboard).

### 3.11 `src/notify.ts` — the OS toast

- `notifyPending(p)` — fires a native OS notification (via `node-notifier`) when a
  call needs approval, so you notice without staring at the browser tab.
  Best-effort; never throws.

### 3.12 `src/cli/` — the command-line entry

- **`index.ts`** — the executable. It loads `quiet.ts` and then answers
  `nodgate hook` directly, without loading the rest of the CLI, because a hook
  runs before every Claude Code tool call and must start fast. Anything else is
  handed to `main.ts`.
- **`quiet.ts`** — hides Node 22's "SQLite is an experimental feature" warning,
  which would otherwise print on every run.
- **`main.ts`** — the `commander` program. Subcommands:
  - `nodgate start [--shared] [--config <path>]` — run a gateway for this client,
    or with `--shared` become a bridge to the background gateway.
  - `nodgate daemon` (hidden) — the background gateway itself.
  - `nodgate status` / `nodgate stop` — list or stop running gateways.
  - `nodgate simulate [--config <path>] [--json] [--limit <n>]` — replays recent
    audit rows (`--limit`, default 5000) against the proposed config.
  - `nodgate suggest [--apply <n|all>] [--json]` — rule suggestions.
  - `nodgate export` — dumps the audit log as JSONL to **stdout**.
  - `nodgate connect` / `nodgate disconnect` — set up or undo the client configs.
  - `nodgate login <server>` — OAuth sign-in for a remote server.
  `configPathFor` picks the config: the one given, else `./nodgate.yaml`, else
  `~/.nodgate/nodgate.yaml`.
- **`start.ts`** — the wiring layer. `startCore(configPath, shared?)` constructs
  audit + approvals + downstream + registry + tool guard + gateway + dashboard,
  wires `notifyPending` to the approval `"pending"` event and tool alerts to
  stderr and the dashboard banner, and starts a retention purge timer; with
  `shared` it also creates the HTTP frontend and its token. `startGateway(...)`
  is `startCore` plus one stdio session (private mode; the tests inject an
  in-memory transport). Also `watchPolicies(...)`, which watches `nodgate.yaml`
  and **hot-reloads** `policies`, `limits`, `defaults`, `scanner` and
  `approval_in_client` into the live config (keeping the last-good version if you
  save a broken file). On startup failure it tears down everything it already
  allocated.
- **`daemon.ts`** — shared mode. `runDaemon(configPath)` is the background
  gateway: it claims `~/.nodgate/daemons/<hash of the config path>.json` with an
  exclusive create (so two clients starting at once cannot both win), writes its
  pid, port and token there (mode 0600), and exits when it has had no client for
  30 seconds. A state file whose daemon no longer answers is treated as stale and
  replaced. `ensureDaemon` finds the daemon or spawns one detached, logging to
  `~/.nodgate/daemon.log`. `runBridge` is what a client actually launches: it
  relays JSON-RPC messages between the client's stdio and the daemon's `/mcp`
  without reading them, and tells the daemon when the client leaves.
  `listDaemons` / `stopDaemons` back `status` and `stop`.
- **`connect.ts`** — `nodgate connect` and `disconnect`. `partitionServers`
  splits a client's `mcpServers` into servers nodgate can front (local `command`,
  remote HTTP `url`) and ones it cannot (legacy SSE; those stay in the client
  config and are reported). `connectClient` is the pure core: it returns the new
  client config (one `nodgate` entry), the servers to move and a record of where
  each came from — for Claude Code that includes servers scoped to the current
  project. `mergeServers` adds them to `nodgate.yaml` keeping its comments (a
  name clash is saved as `<name>-<client>`), and `starterConfigText` is the
  commented starter policy for a new file. `launchEntry` decides how the client
  will start nodgate: the absolute path of this installation, or a pinned
  `npx -y nodgate@<version>` when running from the npx cache (never an unpinned
  name). A `connections.json` next to the config remembers what was moved so
  `disconnectClient` can put it back. Every client file is backed up before it is
  written. `--hooks` adds (and `disconnect` removes) the Claude Code hook entry in
  `~/.claude/settings.json`.

**Output note:** stdout is the MCP protocol channel. Every human log in the whole
codebase goes to `console.error` (stderr). The deliberate stdout writers are
`nodgate export`, `nodgate simulate`, `nodgate suggest` and `nodgate hook` (whose
stdout is read by Claude Code).

### 3.13 `src/frontend/http.ts` — the gateway over localhost HTTP

`createHttpFrontend(gateway, token, opts)` serves the gateway as a Streamable
HTTP MCP server at `/mcp` on the dashboard's port, one transport and one gateway
session per client. Any program on the machine can reach a localhost port, and
so can a web page in the user's browser, so every request must carry the
daemon's bearer token (compared in constant time) and must **not** carry an
`Origin` header, which browsers attach and MCP clients do not. A session whose
event stream has been closed for 10 seconds is taken for dead and removed. The
session count drives the daemon's idle shutdown.

### 3.14 `src/hook.ts` — Claude Code's own tools

`nodgate hook` is a Claude Code `PreToolUse` hook: Claude Code runs it before each
tool call with the call as JSON on stdin. `judgeHook(cfg, input)` treats built-in
tools as the pseudo-server `claude-code` (and `mcp__<server>__<tool>` as that
server), runs the same `decideCall`, and answers `allow`, `deny` or `ask` — or
nothing, which leaves the call to Claude Code's own permissions. Two deliberate
differences from the gateway: the config's *default* action is not applied
(otherwise a default of `approve` would prompt for every file read), and a rule
with no `server` can block or ask but never allow, so a broad MCP rule cannot
quietly approve shell commands. Calls to nodgate's own MCP entry are skipped, as
the gateway judges those. Every verdict is written to the audit log with a
`(hook)` marker. If the hook cannot run, it exits non-zero without blocking: the
call falls back to Claude Code's permissions.

### 3.15 `src/suggest.ts` — rules from your answers

`suggestRules(cfg, records)` looks for tools you were asked about at least three
times and always answered the same way, shapes the rule an "always" click would
have written, and replays it against the history with `decideCall`. A suggestion
that would reverse any answer you gave, or loosen a block, is dropped.

### 3.16 `src/oauth.ts` — signing in to remote servers

`FileOAuthProvider` implements the MCP SDK's `OAuthClientProvider` over a JSON
file in `~/.nodgate/oauth/` (mode 0600, keyed by server URL). The SDK does the
protocol work — discovery, client registration, PKCE, code exchange, refresh.
`runLogin` runs the browser round trip for `nodgate login`: a one-shot callback
server on `127.0.0.1`, with the `state` value checked so no other page can feed
it a code. Inside the gateway the provider has no way to open a browser; when
tokens cannot be refreshed the connection fails with "run `nodgate login`".

### 3.17 Small shared files

- **`src/home.ts`** — `nodgateHome()`: `~/.nodgate`, or `NODGATE_HOME`.
- **`src/version.ts`** — `VERSION` and `PACKAGE_NAME`, read from `package.json`.

---

## 4. `tests/` — how each piece is proven

One test file per module, plus integration and end-to-end. Run `npm test` for the
current count; the real-process e2e runs only with `E2E=1`.

| Test file | Proves |
|-----------|--------|
| `smoke.test.ts` | toolchain runs. |
| `config.test.ts` | config loads, defaults apply, bad YAML/schema/env errors are readable; remote-server and tool-guard settings. |
| `paths.test.ts` | path normalization: `~`, backslashes, `..`, drive roots, case. |
| `matcher.test.ts` | glob + dot-path arg matching, including bare `*`. |
| `engine.test.ts` | first-match-wins, args-phase secret escalation, result-phase, `decideCall` / `decideResult`. |
| `simulate.test.ts` | replay under a proposed policy: unchanged/now-denied/now-allowed/now-approval, secret + injection escalation, report format. |
| `secrets.test.ts` | each secret flag fires; path boundary; unserializable guard. |
| `injection.test.ts` | each injection flag fires; hidden text is uncovered; quiet on emoji, links and pictures; hostile and very large input stays fast. |
| `toolguard.test.ts` | tool-definition scanning and fingerprints; pin on first use, poisoned and changed tools, warn/block/off, trust; the gateway hiding a poisoned tool. |
| `explain.test.ts` | plain-English wording for rules, flags, every kind of outcome, block messages and approval cards. |
| `audit.test.ts` | insert/query/redaction/rate-count/purge. |
| `suggest.test.ts` | when a rule is suggested, what it looks like, and that one which reverses an answer or loosens a block is dropped. |
| `hook.test.ts` | the Claude Code hook: allow/deny/ask/no opinion, the default not applied, unscoped rules never allowing, audit rows, output format. |
| `oauth.test.ts` | a real OAuth server in-process: login, stored tokens, forged reply rejected, refresh without a browser, expired login asks for a new one. |
| `shared.test.ts` | shared mode: several clients on one gateway, token and Origin checks, the question going to the client that called, daemon claim/stale file/idle exit, `stop`, the bridge. |
| `approval.test.ts` | approve/deny/always/timeout + events (fake timers). |
| `writer.test.ts` | rule appended or inserted at a position, comments preserved. |
| `rules-doc.test.ts` | Simple-editor rules ↔ YAML round trip keeps servers and comments. |
| `downstream.test.ts` | real child server: list/call/crash-restart/degraded/timeout; a real HTTP server: headers, rejected credentials; resources and prompts. |
| `registry.test.ts` | collision prefixing, resolve, duplicate first-wins. |
| `gateway.test.ts` | the whole pipeline: allow/deny/approve/secret/injection/rate-limit/fail-closed, where "always" rules land, the audited rule snapshot; approvals asked in the client; several sessions; resources and prompts. |
| `dashboard.test.ts` | routes, SSE, 404s, Host-guard, CSRF, XSS escaping, policy API, tool alerts, suggestions. |
| `start.test.ts` | full stack over in-memory transport: hot-reload, teardown, a poisoned server blocked then trusted. |
| `connect.test.ts` | connect and disconnect: moving servers, project-scoped ones, name clashes, the starter policy, backups, running twice, the launch command, the hook entry. |
| `e2e/smoke.test.ts` | **real spawned `dist/cli/index.js`**: a private gateway over stdio (list/allow/deny/export), and two clients sharing one background gateway that exits when both leave. Runs only with `E2E=1`. |
| `fixtures/echo-server.mjs` | a tiny real MCP server (tools `echo`/`danger`/`crash`/`slow`) used as a fake downstream in several tests **and** the live demo. |
| `fixtures/poisoned-server.mjs` | a real MCP server whose `add` tool carries hidden instructions in its description. |
| `fixtures/library-server.mjs` | a real MCP server with resources (one carrying injected text), a resource template and a prompt. |

---

## 5. `demo/` — the live playground (committed)

- **`nodgate.yaml`** — a demo policy: runs the echo fixture as a fake third-party
  server, allows nothing by default (so `echo` triggers an approval card), denies
  `danger`, denies anything with a secret.
- **`driver.mjs`** — pretends to be an AI agent. Spawns the real built nodgate,
  connects as an MCP client, and makes four calls (list → echo/approve →
  danger/deny → secret/deny) with pauses so you can watch the dashboard.
- **`nodgate-fs.yaml`** — the real-world demo, as a **template**: nodgate in front
  of the official filesystem MCP server, which is given the whole sandbox while
  the policy allows writes only under `allowed/`. `__SANDBOX__` stands for the
  sandbox path.
- **`fs-driver.mjs`** — the agent driver for the filesystem demo. Fills the
  template in for this machine (written to the gitignored
  `demo/fs-sandbox/nodgate-fs.yaml`), then proves nodgate (not the server) blocks an
  out-of-scope write and a secret-bearing write, while allowing an in-scope one.

---

## 6. `docs/` — the paper trail

- `docs/superpowers/specs/2026-07-05-nodgate-mcp-gateway-design.md` — the original
  design spec (architecture, policy semantics, error handling, the secret-deny
  precedence decision). The other files in `specs/` are the design notes for each
  later feature. They record what was decided at the time; where they differ from
  this file, the code and this file are current.
- `docs/superpowers/plans/2026-07-05-nodgate-mcp-gateway.md` — the 16-task
  implementation plan the first version was built from (TDD, step by step).
- `docs/superpowers/FOLLOWUPS.md` — the honest backlog: known gaps and next ideas.

---

## 7. One call, end to end (worked example)

You run `nodgate start`. Your agent asks to call `write_file` with
`{ path: "/etc/hosts", content: "..." }`:

1. **Frontend** (`gateway.ts`) receives the MCP `tools/call`.
2. **Registry** resolves `write_file` → `{ server: "filesystem", tool: "write_file" }`.
3. **Scanner** (`secrets.ts`) sees `/etc/hosts` is outside your `allowed_roots` →
   flag `path:outside-roots`.
4. **Policy** (`engine.ts`, `decideCall`): your rules allow `filesystem/write_file`
   only under `~/projects/**`, so the first match is… whatever matched. Then the
   `path:` flag meets a `deny`-on-secret rule → **escalates to deny**.
5. **Audit** (`store.ts`) records: deny, the flag, the rule, `forwarded: false`.
6. **Frontend** returns `Blocked by nodgate: The request contains a file path
   outside the allowed folders, which rule … blocks. …` to the agent. The file is
   never touched. You see the blocked call, with the same sentence, in the
   dashboard.

Had the decision been `approve`, step 4.5 would have paused on
the approval: asked you in the client if it can, popped a card in the dashboard
+ an OS toast, and waited for your answer before doing anything.

---

## 8. Where to start reading if you're new

1. `src/gateway.ts` — read `pipeline`; it names every stage in order.
2. `src/policy/engine.ts` — the decision logic those stages call.
3. `src/config/schema.ts` — the shape of everything.
4. `demo/driver.mjs` + `demo/nodgate.yaml` — see it move.

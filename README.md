# nodgate

**Test your AI agent's safety rules against what it actually did — before you turn them on.**

nodgate is a local gateway between your agent (Claude Code, Claude Desktop, Cursor, ...) and every MCP server it uses. Each tool call passes a policy check, optional human approval, heuristic secret/injection scanning, and lands in an audit log. The difference: you can dry-run any policy change against your own recorded history and see exactly which past calls would change decision — so you ship rules on evidence, not guesswork.

**Zero infrastructure.** One process, one SQLite file, no cloud, no account — runs on your laptop.

## Quickstart

nodgate is not on npm yet (the `nodgate` package there is an unrelated project — do not `npx nodgate`). Run it from a clone:

```bash
git clone https://github.com/Gauravr08/Warden.git && cd Warden
npm install && npm run build

# 1. Generate nodgate.yaml from your existing client config (dry run first)
node dist/cli/index.js import --client claude-desktop
# 2. Apply the swap (timestamped backup is made automatically)
node dist/cli/index.js import --client claude-desktop --apply
# 3. Restart your client. Done — every tool call now flows through nodgate.
```

Your client config now launches this build of nodgate by absolute path; your original servers live in `nodgate.yaml`. Open the dashboard (URL printed on startup, default `http://127.0.0.1:9977`) to watch calls and answer approval prompts. In the rest of this README, `nodgate` means `node dist/cli/index.js` (or run `npm link` once).

`import` migrates local (`command`) servers and remote HTTP (`url`) servers. A server it cannot front (the legacy SSE transport) is left in the client config and reported, because it then bypasses nodgate.

## Simulate before you ship

Writing first-match-wins glob rules blind is the real pain. `nodgate simulate` replays your **recorded audit history** against a **proposed** `nodgate.yaml` and tells you exactly which past calls would change decision — *before* you apply it:

```bash
# edit nodgate.yaml however you like, then:
nodgate simulate --config nodgate.yaml
```

```
Replayed 4 calls from the audit log against the proposed policy.

  unchanged:         3
  now DENIED:        1   (were allowed or asked before)
  now ALLOWED:       0   (were denied or asked before)
  now need APPROVAL: 0   (were allowed or denied before)

Changed decisions:
  allow -> DENY  fs/read_text_file  — default action
```

Every changed call names the new rule that caused it. Add `--json` for a machine-readable result. It reuses the exact same policy engine the live gateway runs — including secret/path and prompt-injection escalation — so the preview matches reality. The dashboard's **Policy** tab does the same thing in the browser: edit your rules, click **Preview changes** to see which past calls would change, then **Apply** to save it — nodgate hot-reloads the new rules with no restart. The tab has two modes: **Simple**, a form with plain-language choices (Allow / Ask me / Block) for people who do not write YAML, and **YAML**, the raw file. (Only policies, limits, defaults and scanner are editable there; `servers`, `audit` and `dashboard` stay file-only so a web page can never change which commands nodgate spawns.) The CLI command remains for scripts and CI. Calls that were rate-limited or decided by a human click are compared by the policy verdict behind them, so replaying an unchanged policy reports zero changes. (Rate limits themselves are time-window dependent and are not simulated.) Pair it with the dashboard's **Why** column, which explains every real call in plain English ("The request contains an AWS access key, which rule 1 blocks"), and you can write policy with confidence instead of guessing. A blocked agent gets the same explanation, plus where the user can change the rule.

## Policies

`nodgate.yaml`, first match wins, unknown tools ask you first:

```yaml
defaults:
  action: approve         # not matched by any rule -> ask the human

policies:
  - match: { server: github, tool: "get_*" }
    action: allow          # reads are fine
  - match: { server: github, tool: "delete_*" }
    action: deny
  - match: { server: filesystem, tool: write_file,
             args: { path: "~/projects/**" } }
    action: allow          # writes only inside my projects
  - match: { tool: "*", args_contain_secret: true }
    action: deny           # nothing that smells like a credential leaves

limits:
  - match: { server: github }
    max_calls_per_hour: 100
```

Actions: `allow`, `deny`, `approve` (pause for a click in the dashboard; timeout denies). Edits hot-reload; invalid edits keep the last good policy.

"Always allow / Always deny" on an approval card writes a rule for you. If a rule asked, the new rule goes just ahead of it and keeps its conditions, so it takes effect without overriding anything else; if nothing matched (the default asked), it goes at the end. On a *flagged result*, the rule is scoped to flagged results from that tool.

A limit counts every call that could be forwarded — allowed ones and ones waiting for your click — and is checked before nodgate asks you.

## Servers: local and remote

```yaml
servers:
  filesystem:                      # a local child process
    command: npx
    args: ["-y", "@modelcontextprotocol/server-filesystem", "~/projects"]
    env: { SOME_TOKEN: "${SOME_TOKEN}" }
  hosted:                          # a remote Streamable HTTP server
    url: "https://mcp.example.com/mcp"
    headers: { Authorization: "Bearer ${HOSTED_TOKEN}" }
    timeout_ms: 900000             # optional, per server; default is 10 minutes
```

`${VAR}` is read from nodgate's environment, so tokens stay out of the file. Remote servers authenticate with static headers; servers that only offer an OAuth login are not supported yet.

## Tool-definition guard

A tool's description is read by the model on every turn, so a malicious server can hide instructions in it ("tool poisoning"), or ship a clean tool and change it later ("rug pull"). nodgate pins each tool's definition the first time it sees a clean one, and raises a **Tool alert** in the dashboard when a definition looks like hidden instructions or differs from the pinned version. You read it and click **Trust this version**, or leave it.

```yaml
scanner:
  tool_definitions: warn    # off | warn (default: alert, tool stays visible) | block (hidden from the agent until trusted)
```

## Threat model — honest version

**Stops:** unvetted MCP servers doing destructive/out-of-scope things silently; credentials wandering out through tool args; rate-runaway agents; known prompt-injection shapes in tool results reaching your agent unreviewed; known tool-poisoning shapes in tool descriptions, and any silent change to a tool you already use (in `block` mode; `warn` only tells you); "what did the agent actually do?" (audit log with redaction).

**Does not stop:** a sophisticated injection crafted to evade regex heuristics; a malicious server abusing access you explicitly allowed; anything outside MCP (the agent's own shell access, network, etc.). Scanning is defense-in-depth, not a guarantee, and its detection and false-positive rates have not been measured against a public benchmark yet. Only tools are proxied: a server's resources and prompts are not exposed through nodgate. Give risky servers `approve`-by-default policies, not `allow`.

## How nodgate fits with your client's permissions

Claude Code and similar clients already let you allow, ask, or deny MCP tools by name — use those for simple name-based rules. nodgate adds what they don't: it inspects the *arguments* and *results* of each call (secrets, paths, prompt injection), keeps one audit trail across every client and server, and lets you simulate a policy against your history before applying it. The client's permissions are a coarse gate at the tool level; nodgate is a fine-grained one at the call level. Run them together — they don't conflict.

## Commands

| Command | What it does |
|---|---|
| `nodgate start [--config nodgate.yaml]` | Run the gateway (stdio MCP server + dashboard) |
| `nodgate simulate [--config nodgate.yaml] [--json]` | Dry-run a proposed policy against recorded history; show what would change |
| `nodgate import --client <kind> [--apply]` | Migrate `claude-desktop` / `claude-code` / `cursor` config |
| `nodgate status` | Is a gateway running, where is the dashboard |
| `nodgate export` | Audit log as JSONL on stdout |

## Development

```bash
npm install
npm test          # unit + integration
npm run build
npm run test:e2e  # real processes end to end
```

MIT license. Node >= 20.

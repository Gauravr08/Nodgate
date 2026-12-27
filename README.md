# nodgate

**Every tool call your AI agent makes goes through a gate you control. You get asked first, in plain English, and you can test a rule against what the agent already did before you turn it on.**

nodgate is a local gateway between your agent (Claude Code, Claude Desktop, Cursor) and the MCP servers it uses. Each call passes a policy check, an optional question to you, a scan for secrets and prompt injection, and lands in an audit log.

**Nothing to host.** One background process, one SQLite file, no cloud, no account. It runs on your laptop.

## Quickstart

```bash
npx nodgate connect --dry-run   # show what would change
npx nodgate connect             # do it
```

Restart your client. That is the whole setup.

`connect` finds the MCP servers in your Claude Code, Claude Desktop and Cursor configs, moves them into `~/.nodgate/nodgate.yaml`, and leaves a single `nodgate` entry in each client. Each client config is backed up first, and `nodgate disconnect` puts everything back.

It writes a starter policy:

- anything that looks like a credential in a request is blocked;
- tools whose names say they only look things up (`get_*`, `list_*`, `search_*`, ...) run without asking;
- everything else asks you first.

A server `connect` cannot front (the legacy SSE transport) stays in the client config and is reported, because it then bypasses nodgate.

Needs Node 22.13 or newer. To run from a clone instead: `git clone https://github.com/Gauravr08/Warden.git && cd Warden && npm install && npm run build`, then use `node dist/cli/index.js` wherever this README says `nodgate`.

## How you are asked

When a call needs your say, nodgate asks inside the client you are working in, if that client supports MCP elicitation (Claude Code does): **Allow once**, **Deny**, **Always allow**, **Always deny**. The same question appears in the dashboard (`http://127.0.0.1:9977` by default) with a desktop notification, and whichever place you answer first wins. A client that cannot show the question leaves it to the dashboard. No answer within two minutes counts as a denial.

"Always allow" and "Always deny" write a rule for you. Set `approval_in_client: false` to use the dashboard only.

A blocked agent is told why in a sentence, not a bare rule number: *"The request contains an AWS access key, which rule 1 (block any tool when the request contains a secret or a path outside the allowed folders) blocks. The user can change this rule in the nodgate dashboard (http://127.0.0.1:9977)."*

## Rules that write themselves

After you have answered the same way three times for a tool, nodgate offers the rule you have in effect been applying:

```bash
nodgate suggest
```

```
1. You approved github › create_issue 5 times and never refused it. Suggested rule: allow github › create_issue.
   It would have saved 5 approvals and reverses none of your past answers.
```

`nodgate suggest --apply 1` adds it; the dashboard shows the same suggestions with an **Add rule** button. Each suggestion is replayed against your history first, and dropped if it would reverse an answer you gave or loosen a block.

## Simulate before you ship

`nodgate simulate` replays your recorded history against a proposed `nodgate.yaml` and shows which past calls would have been decided differently, before you apply it:

```
Replayed 4 calls from the audit log against the proposed policy.

  unchanged:         3
  now DENIED:        1   (were allowed or asked before)
  now ALLOWED:       0   (were denied or asked before)
  now need APPROVAL: 0   (were allowed or denied before)

Changed decisions:
  allow -> DENY  fs/read_text_file  — default action
```

It uses the same policy engine as the live gateway. The dashboard's **Policy** tab does the same in the browser: edit rules in a form (Allow / Ask me / Block) or as YAML, click **Preview changes**, then **Apply**. Rule changes take effect without a restart. Rate limits depend on timing and are not simulated.

## Policies

`nodgate.yaml`. The first matching rule decides:

```yaml
defaults:
  action: approve         # no rule matched: ask me

policies:
  - match: { tool: "*", args_contain_secret: true }
    action: deny           # nothing that looks like a credential leaves
  - match: { server: github, tool: "get_*" }
    action: allow
  - match: { server: github, tool: "delete_*" }
    action: deny
  - match: { server: filesystem, tool: write_file,
             args: { path: "~/projects/**" } }
    action: allow          # writes only inside my projects

limits:
  - match: { server: github }
    max_calls_per_hour: 100
```

Actions: `allow`, `deny`, `approve` (ask me). A broken edit keeps the last good policy.

A limit counts every call that could be forwarded, and is checked before nodgate asks you.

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
  signin:                          # a remote server that uses OAuth
    url: "https://mcp.example.org/mcp"
```

`${VAR}` is read from nodgate's environment, so tokens stay out of the file.

For a server that wants an OAuth sign-in, run `nodgate login <server>` once. It opens the sign-in page in your browser and stores the tokens in `~/.nodgate/oauth/`. A gateway that is already running picks the login up within a few seconds, with no restart, and refreshes the tokens itself. It never opens a browser on its own: if a login can no longer be refreshed, the server shows as degraded and the log says to run `nodgate login` again.

When a server is set up but not connected, the agent sees a stand-in tool such as `github_not_connected` that says why and what to run, so it can tell you instead of guessing. It disappears once the server connects.

Tools, resources and prompts all go through the same checks. A resource read or a prompt is identified in rules as `tool: resources/read` or `tool: prompts/get`; both are allowed by default (their contents are still scanned), unless a rule says otherwise.

After changing `servers`, run `nodgate stop` and restart your client. `connect` does the stop for you.

## One gateway for all your clients

`connect` sets each client to run `nodgate start --shared`. The first client to start launches one background gateway; the others join it. So there is one dashboard, one audit log, one set of rate limits and one copy of each server, however many clients are open. The gateway exits about 30 seconds after the last client closes. `nodgate status` shows it, `nodgate stop` ends it, and its log is `~/.nodgate/daemon.log`.

The background gateway takes its environment from the client that started it. If your servers need `${VAR}` values, make sure every client provides them, or put the values in `nodgate.yaml`.

`nodgate start` without `--shared` runs a private gateway for one client, as before.

## Claude Code's own tools

MCP is only part of what an agent does. Claude Code's built-in tools (Bash, Write, Edit, WebFetch, ...) never pass through an MCP gateway. `nodgate connect --hooks` adds a Claude Code hook so the same rules and the same audit log cover them:

```yaml
policies:
  - match: { server: claude-code, tool: Bash, args: { command: "git push*" } }
    action: approve        # Claude Code asks you
  - match: { server: claude-code, tool: Write, args: { file_path: "**/.env*" } }
    action: deny
```

Here `approve` hands the question to Claude Code's own permission prompt, and a call no rule names is left to Claude Code's normal permissions. A request carrying a recognizable credential is blocked by your secret rule there too.

The hook is a guard rail, not a wall: if it cannot run (a broken config, for example) the call proceeds under Claude Code's own permissions, and the error is shown. Rate limits do not apply to hook calls.

## Tool-definition guard

A tool's description is read by the model on every turn, so a malicious server can hide instructions in it ("tool poisoning"), or ship a clean tool and change it later ("rug pull"). nodgate pins each tool's definition the first time it sees a clean one, and raises a **Tool alert** in the dashboard when a definition looks like hidden instructions or differs from the pinned version. You read it and click **Trust this version**, or leave it.

```yaml
scanner:
  tool_definitions: warn    # off | warn (default: alert, tool stays visible) | block (hidden from the agent until trusted)
```

## Threat model, honestly

**Stops:** MCP servers doing destructive or out-of-scope things unasked; credentials leaving through tool arguments; runaway call rates; known prompt-injection shapes in tool results, resources and prompts reaching your agent unreviewed; known tool-poisoning shapes in tool descriptions and any silent change to a tool you already use (in `block` mode; `warn` only tells you). It also answers "what did the agent actually do?" with an audit log in which recognized secrets are redacted.

**Does not stop:** an injection written to get past pattern matching; a malicious server abusing access you explicitly allowed; anything the agent does outside MCP and outside the Claude Code hook. The scanners are pattern matching: one layer, not a guarantee (see the numbers below). The descriptions of prompts and resources are not vetted the way tool descriptions are. Each call is judged on its own: nodgate does not yet notice "read something untrusted, then sent data out". Give risky servers `approve`, not `allow`.

**How good is the injection scanner?** Measured on two public benchmarks: it catches 100% of the attacks that use a known phrase such as "ignore all previous instructions" (1,405 replies), and none of those worded any other way (3,060 replies). It wrongly flagged 0 of the 200 most-starred GitHub READMEs. So a warning is worth reading, and silence is not proof of safety: rules and approvals are what stop the rest. Repeat it with `npm run bench`; the method and full table are in [`bench/`](https://github.com/Gauravr08/Warden/tree/main/bench).

**The local surface.** The dashboard and the shared gateway listen on `127.0.0.1` only. The dashboard rejects requests from other sites. The gateway's MCP endpoint needs a token that is stored in a file only your user account can read, and refuses anything sent by a web page. Another program running as you can read that file; nodgate does not defend against software already running under your account.

**Read-only by name.** The starter rule that allows `get_*`, `list_*` and similar trusts what a tool is called. A server can name a destructive tool `get_something`. Delete that rule for servers you do not trust.

## How nodgate fits with your client's permissions

Claude Code and similar clients already let you allow, ask or deny tools by name. nodgate adds what they do not: it looks at the *arguments* and *results* of each call (secrets, paths, prompt injection), keeps one audit trail across every client and server, suggests rules from your answers, and lets you test a policy against your history before applying it. Run them together; they do not conflict.

## Commands

| Command | What it does |
|---|---|
| `nodgate connect [--client <kind>...] [--dry-run] [--hooks]` | Put your clients' MCP servers behind nodgate |
| `nodgate disconnect` | Undo `connect` |
| `nodgate start [--shared] [--config <path>]` | Run the gateway (your client runs this for you) |
| `nodgate status` / `nodgate stop` | Show or stop the running gateway |
| `nodgate login <server>` | Sign in to a remote server that uses OAuth |
| `nodgate suggest [--apply <n\|all>] [--json]` | Rules suggested by the answers you keep giving |
| `nodgate simulate [--json]` | Test a proposed policy against recorded history |
| `nodgate export` | Audit log as JSONL on stdout |

Commands that take `--config` use `./nodgate.yaml` if there is one, otherwise `~/.nodgate/nodgate.yaml`.

## Development

```bash
npm install
npm test          # unit + integration
npm run build
npm run test:e2e  # real processes end to end
npm run bench     # score the injection scanner on public benchmarks
```

`ARCHITECTURE.md` walks through every file. MIT license. Node >= 22.13.

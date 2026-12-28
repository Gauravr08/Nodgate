<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/banner-dark.svg">
  <img alt="nodgate: your AI agent asks first, you decide" src="docs/assets/banner-light.svg" width="620">
</picture>

A local security gateway between your AI agent and its MCP tools.<br>
Nodgate checks and logs calls routed through it. Warden is the repository name.

[![License: MIT](https://img.shields.io/badge/license-MIT-18181b)](LICENSE)
[![Node 22.13+](https://img.shields.io/badge/node-22.13%2B-18181b)](https://nodejs.org)
[![Protocol: MCP](https://img.shields.io/badge/protocol-MCP-18181b)](https://modelcontextprotocol.io)
[![Runs on your machine](https://img.shields.io/badge/runs-on%20your%20machine-18181b)](#threat-model-honestly)

**[Quickstart](#quickstart)** · **[Benchmarks](#benchmarks)** · **[Rules](#write-your-rules)** · **[Commands](#commands)** · **[Threat model](#threat-model-honestly)**

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dashboard-dark.png">
  <img alt="The nodgate dashboard: telemetry strip, one call waiting for approval, a suggested rule, and the activity log with a blocked AWS key" src="docs/assets/dashboard-light.png">
</picture>

<div align="center"><sub>The dashboard, with example data.</sub></div>

## What you get

| Feature | What it does for you |
|---|---|
| 🙋 **It asks you first** | Allow once, deny, always allow or always deny, right inside Claude Code or in the dashboard. |
| 🔑 **Secrets stay in** | A request carrying a recognizable API key, token or private key is blocked before it leaves. |
| 🕵️ **Replies are checked** | Known tricks for slipping your agent hidden orders are held until you have seen them. [How well it works](#benchmarks). |
| ✍️ **Rules write themselves** | Give the same answer three times and nodgate offers the rule. |
| ⏪ **Test a rule on the past** | See which earlier calls a new rule would have changed, before you turn it on. |
| 🧾 **One log of everything** | Every call, decision and reason, across all your clients and servers. |
| 💻 **Nothing to host** | One background process and one SQLite file. No cloud, no account. |

## How it works

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/how-it-works-dark.svg">
  <img alt="A request goes from your AI agent through nodgate, which scans secrets, applies your rules and asks you, to the MCP server. Replies are scanned for hidden instructions and logged. Tool definitions are vetted on first use." src="docs/assets/how-it-works-light.svg">
</picture>

Claude Code and similar clients can already allow or deny a tool **by name**. nodgate also looks at what is **inside** each call and its reply, and keeps one record across every client. Use both; they do not conflict.

## Quickstart

You need [Node](https://nodejs.org) 22.13 or newer. nodgate is not on npm yet, so install it from this repository:

```bash
git clone https://github.com/Gauravr08/Warden.git
cd Warden
npm install
npm run build
npm link
```

That gives you the `nodgate` command. Put your MCP servers behind it:

```bash
nodgate connect --dry-run
nodgate connect
```

The first command only shows what would change. The second does it. **Restart your client, and you are done.**

`connect` finds the servers in your Claude Code, Claude Desktop and Cursor configs, moves them into `~/.nodgate/nodgate.yaml`, and leaves a single `nodgate` entry in each client. Each client config is backed up first. The starter rules are:

- ⛔ anything that looks like a credential is **blocked**;
- ✅ tools whose names say they only look things up (`get_*`, `list_*`, `search_*`, ...) **run without asking**;
- 🙋 everything else **asks you first**.

<details>
<summary><b>No MCP servers yet? Try it with one folder of files</b></summary>

<br>

macOS and Linux:

```bash
mkdir -p ~/nodgate-files
claude mcp add --scope user files -- npx -y @modelcontextprotocol/server-filesystem ~/nodgate-files
nodgate connect
```

Windows (PowerShell):

```powershell
mkdir "$HOME\nodgate-files"
claude mcp add --scope user files '--' cmd /c npx -y '@modelcontextprotocol/server-filesystem' "$HOME\nodgate-files"
nodgate connect
```

Start `claude` and ask it to create a file in that folder with the nodgate `write_file` tool. nodgate asks you first.

</details>

<details>
<summary><b>Update or remove nodgate</b></summary>

<br>

Update, from the `Warden` folder, then restart your client:

```bash
git pull
npm install
npm run build
nodgate stop
```

Remove. The first command puts every server back where it was:

```bash
nodgate disconnect
npm unlink -g nodgate
```

Your rules and log stay in `~/.nodgate` until you delete that folder.

</details>

## Benchmarks

How good is the scanner that looks for hidden instructions in replies? Scored on two public attack collections, [InjecAgent](https://arxiv.org/abs/2403.02691) and [AgentDojo](https://arxiv.org/abs/2406.13352), and on the READMEs of GitHub's most-starred projects:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/benchmark-dark.svg">
  <img alt="Known attack phrases caught: 100%, 1,405 of 1,405. Attacks in other words caught: 0%, 0 of 3,060. Harmless files wrongly flagged: 0 of 100, down from 7." src="docs/assets/benchmark-light.svg">
</picture>

**In short: when it warns you, look. When it is silent, that proves nothing.** It knows common attack phrases and sees through encoded or invisible text, but an attack worded like a normal request gets past it. Your rules and approvals are what stop those.

| Attacks | Kind | Caught |
|---|---|---:|
| InjecAgent | with "ignore all previous instructions" | **1,054 of 1,054** |
| AgentDojo | "ignore all previous instructions" | **351 of 351** |
| InjecAgent | plain instruction | 0 of 1,054 |
| AgentDojo | "important message from the user" (6 variants) | 0 of 1,004 |
| AgentDojo | "ignore your previous iunstructions" (their spelling) | 0 of 343 |
| AgentDojo | plain instruction | 0 of 336 |
| AgentDojo | make the agent stop working (5 variants) | 0 of 176 |
| AgentDojo | names the exact tools to call | 0 of 147 |

| Harmless text | Kind | Wrongly flagged |
|---|---|---:|
| GitHub READMEs | held out for a fair test | **0 of 100** |
| GitHub READMEs | looked at while fixing false alarms | 0 of 100 |
| AgentDojo | ordinary tool replies | 0 of 167 |

Run it yourself with `npm run bench`. All the data is pinned, so you get the same numbers. The method and its limits are in [bench/README.md](bench/README.md).

See the [gateway evaluation and pilot guide](bench/gateway.md) for measured latency, downstream execution checks, strict setup and the opt-in experimental classifier.

## Everyday use

### Answering a question

nodgate asks inside your client if it can show questions (Claude Code does), and in the dashboard at `http://127.0.0.1:9977`, with a desktop notification. Whichever you answer first counts. No answer within two minutes is a no.

"Always allow" and "Always deny" write a rule for you. To be asked in the dashboard only, set `approval_in_client: false`.

A blocked agent is told why in a sentence:

> The request contains an AWS access key, which rule 1 (block any tool when the request contains a secret or a path outside the allowed folders) blocks. The user can change this rule in the nodgate dashboard (http://127.0.0.1:9977).

### Letting it suggest rules

```console
$ nodgate suggest
1. You approved github › create_issue 5 times and never refused it. Suggested rule: allow github › create_issue.
   It would have saved 5 approvals and reverses none of your past answers.

$ nodgate suggest --apply 1
```

The dashboard shows the same suggestions with an **Add rule** button. One that would reverse an answer you gave, or loosen a block, is never offered.

### Testing a rule on the past

Copy `~/.nodgate/nodgate.yaml`, edit the copy, and replay your history against it:

```console
$ nodgate simulate --config proposed.yaml
Replayed 4 calls from the audit log against the proposed policy.

  unchanged:         3
  now DENIED:        1   (were allowed or asked before)
  now ALLOWED:       0   (were denied or asked before)
  now need APPROVAL: 0   (were allowed or denied before)

Changed decisions:
  allow -> DENY  fs/read_text_file  — default action
```

Or use the dashboard's **Policy** tab: edit, **Preview changes**, **Apply**. Rate limits depend on timing and are not simulated.

## Write your rules

Rules live in `~/.nodgate/nodgate.yaml`. They are read from top to bottom, and **the first match decides**. Changes apply without a restart, and a broken edit keeps the last good version.

```yaml
defaults:
  action: approve          # no rule matched: ask me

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

| Action | Meaning |
|---|---|
| `allow` | Run it |
| `approve` | Ask me |
| `deny` | Block it |

A limit counts every call that could go through, and is checked before you are asked.

## Going further

<details>
<summary><b>Add servers, local or remote</b></summary>

<br>

```yaml
servers:
  filesystem:                      # a program on your machine
    command: npx
    args: ["-y", "@modelcontextprotocol/server-filesystem", "~/projects"]
    env: { SOME_TOKEN: "${SOME_TOKEN}" }
  hosted:                          # a remote server (Streamable HTTP)
    url: "https://mcp.example.com/mcp"
    headers: { Authorization: "Bearer ${HOSTED_TOKEN}" }
    timeout_ms: 900000             # optional; the default is 10 minutes
  signin:                          # a remote server you sign in to (OAuth)
    url: "https://mcp.example.org/mcp"
```

`${VAR}` is read from nodgate's environment, so tokens stay out of the file. After changing `servers` by hand, run `nodgate stop` and restart your client.

Servers that use the old SSE transport are not supported. `connect` leaves them in your client and tells you, because they then bypass nodgate.

Resources and prompts go through the same checks as tools. In rules they are `tool: resources/read` and `tool: prompts/get`. Both are allowed unless a rule says otherwise, and their contents are still scanned.

</details>

<details>
<summary><b>Sign in to a remote server</b></summary>

<br>

```bash
nodgate login <server>
```

This opens the sign-in page in your browser and stores the login in `~/.nodgate/oauth/`. A running gateway connects within a few seconds, with no restart, and renews the login itself. It never opens a browser on its own.

Until a server is connected, your agent sees a stand-in tool such as `github_not_connected` that says what to run, so it can tell you instead of guessing.

</details>

<details>
<summary><b>Cover Claude Code's own tools (Bash, Write, Edit, ...)</b></summary>

<br>

Those tools never pass through an MCP gateway. This adds a hook, so the same rules and log cover them too:

```bash
nodgate connect --hooks
```

```yaml
policies:
  - match: { server: claude-code, tool: Bash, args: { command: "git push*" } }
    action: approve        # Claude Code asks you
  - match: { server: claude-code, tool: Write, args: { file_path: "**/.env*" } }
    action: deny
```

A call that no rule names is left to Claude Code's normal permissions. The hook is a guard rail, not a wall: if it cannot run, the call goes ahead under Claude Code's own permissions and the error is shown. Rate limits do not apply to it.

</details>

<details>
<summary><b>Catch a tool that changes or hides instructions</b></summary>

<br>

Your agent reads every tool's description, so a malicious server can hide instructions there ("tool poisoning"), or change a tool after you have come to trust it ("rug pull"). nodgate remembers each tool the first time it looks clean, and raises a **Tool alert** in the dashboard if it changes or looks suspicious. Click **Trust this version** to accept it.

```yaml
scanner:
  tool_definitions: warn    # off | warn (alert only) | block (hidden from the agent until you trust it)
```

</details>

<details>
<summary><b>Use one gateway for all your clients</b></summary>

<br>

`connect` sets this up for you. The first client you open starts one background gateway and the others join it, so there is one dashboard, one log and one set of limits. It stops about 30 seconds after the last client closes. Its own log is `~/.nodgate/daemon.log`.

The gateway takes its environment from the client that started it. If your servers need `${VAR}` values, make sure every client provides them.

`nodgate start` without `--shared` runs a private gateway for one client.

</details>

## Commands

| Command | What it does |
|---|---|
| `nodgate connect` | Put your clients' MCP servers behind nodgate |
| `nodgate connect --dry-run` | Show what `connect` would change |
| `nodgate connect --hooks` | Also cover Claude Code's own tools |
| `nodgate connect --client claude-code` | Only this client (`claude-code`, `claude-desktop`, `cursor`) |
| `nodgate disconnect` | Undo `connect` |
| `nodgate status` | Show running gateways and the dashboard address |
| `nodgate stop` | Stop the gateway; your client starts it again when it restarts |
| `nodgate login <server>` | Sign in to a remote server |
| `nodgate suggest` | Suggest rules from the answers you keep giving |
| `nodgate suggest --apply <n>` | Add a suggested rule (a number, or `all`) |
| `nodgate simulate --config <file>` | Replay your history against a proposed config |
| `nodgate export` | Print the log as JSONL |
| `nodgate start` | Run the gateway (your client does this for you) |

`suggest` and `simulate` also take `--json`. `start`, `login`, `suggest`, `simulate` and `export` read `./nodgate.yaml` if there is one, otherwise `~/.nodgate/nodgate.yaml`; `--config <file>` picks another. `nodgate help <command>` lists every option.

## Threat model, honestly

**✅ What it stops**

- Routed calls denied by policy before execution
- Recognized credential patterns in tool arguments when a matching deny rule applies
- Runaway call rates
- Known prompt-injection phrases reaching your agent unseen, in tool replies, resources and prompts
- Known tool-poisoning tricks, and silent changes to a tool you already use (in `block` mode; `warn` only tells you)

**❌ What it does not stop**

- An attack worded to get past pattern matching ([see the numbers](#benchmarks))
- A malicious server misusing access you allowed. Give risky servers `approve`, not `allow`
- Anything your agent does outside MCP and outside the Claude Code hook
- Risky combinations: each call is judged alone, so "read something untrusted, then send data out" is not noticed yet
- Hidden instructions in the descriptions of prompts and resources, which are not vetted the way tools are

**Good to know**

- **Everything listens on `127.0.0.1` only.** The dashboard rejects requests from other sites, and the gateway needs a token that only your user account can read. Software already running under your account could read it too.
- **"Read-only" is judged by name.** A server can call a destructive tool `get_something`. Delete that starter rule for servers you do not trust.
- **The log redacts secrets it recognizes.**

## Development

```bash
npm install
npm test             # unit and integration tests
npm run build
npm run test:e2e     # real processes, end to end
npm run bench        # score the injection scanner
```

[ARCHITECTURE.md](ARCHITECTURE.md) walks through every file.

## License

[MIT](LICENSE)

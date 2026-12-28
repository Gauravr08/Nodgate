<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/banner-dark.svg">
  <img alt="nodgate: your AI agent asks first, you decide" src="docs/assets/banner-light.svg" width="620">
</picture>

**A local gateway for AI agents and their MCP tools.**<br>
Decide which calls can run, review flagged replies and see why each decision was made.

[![License: MIT](https://img.shields.io/badge/license-MIT-18181b)](LICENSE)
[![Node 22.13+](https://img.shields.io/badge/node-22.13%2B-18181b)](https://nodejs.org)
[![Protocol: MCP](https://img.shields.io/badge/protocol-MCP-18181b)](https://modelcontextprotocol.io)
[![Runs on your machine](https://img.shields.io/badge/runs-on%20your%20machine-18181b)](#threat-model-honestly)

**[Quickstart](#quickstart)** · **[Benchmarks](#benchmarks)** · **[Rules](#write-your-rules)** · **[Commands](#commands)** · **[Threat model](#threat-model-honestly)**

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dashboard-dark.png">
  <img alt="Nodgate Home showing one allowed echo, one denied call and a reply flagged by the experimental classifier" src="docs/assets/dashboard-light.png">
</picture>

<div align="center"><sub>The local demo shows two completed calls and one reply waiting for review.</sub></div>

## What you get

| Feature | What it does for you |
|---|---|
| 🙋 **It asks you first** | Allow once, deny, always allow or always deny, right inside Claude Code or in the dashboard. |
| 🔑 **Secrets stay in** | A request carrying a recognizable API key, token or private key is blocked before it leaves. |
| 🕵️ **Replies are checked** | Pattern checks and optional local classifiers flag suspicious tool replies for review. [How well it works](#benchmarks). |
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
git clone --branch feat/warden https://github.com/Gauravr08/Nodgate.git
cd Nodgate
npm ci
npm run build
```

### Try the dashboard without changing your client

```bash
npm run demo:review
```

Open the local URL printed in the terminal. The demo uses a temporary database and a test server. It allows one echo and blocks a simulated restricted call. A third call returns harmless text that the combined classifier flags by mistake.

Open **Approvals** and choose **Deny**. In **Activity**, check that the reply was withheld. Home should now show **1 allowed, 2 denied, 0 waiting**. The tool already ran. Denying its reply prevents the agent from seeing it, but cannot undo a write. The demo closes one minute after your decision.

### Connect your own tools

Run these commands from the repository to install the CLI and preview changes before applying them.

```bash
npm link
nodgate connect --strict --dry-run
nodgate connect --strict
```

Strict mode stops before writing if a selected config cannot be read, a transport is unsupported or a project server would become available across projects. After a successful connection, **restart your client**. Direct connections outside Nodgate remain outside its control.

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

Update, from the `Nodgate` folder, then restart your client:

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

**How well does detection transfer to tool replies?** We trained a second local classifier on the [SPML chatbot dataset](https://huggingface.co/datasets/reshabhs/SPML_Chatbot_Prompt_Injection). It improved detection on held-out chatbot prompts. On MCP-style replies it caught no additional attacks and flagged four more benign examples.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/benchmark-dark.svg">
  <img alt="F1 rose from 43.88% to 92.93% on SPML prompts and fell from 41.21% to 41.15% on tool replies." src="docs/assets/benchmark-light.svg">
</picture>

| Evaluation | Scanner | Caught | False alarms | Precision | Recall | F1 |
|---|---|---:|---:|---:|---:|---:|
| SPML prompts | Hybrid | 357/1,260 | 10/348 | 97.28% | 28.33% | 43.88% |
| SPML prompts | Combined | 1,104/1,260 | 12/348 | 98.92% | 87.62% | 92.93% |
| AgentDojo + READMEs | Default | 351/2,357 | 0/267 | 100% | 14.89% | 25.92% |
| AgentDojo + READMEs | Hybrid | 614/2,357 | 9/267 | 98.56% | 26.05% | 41.21% |
| AgentDojo + READMEs | Combined | 614/2,357 | 13/267 | 97.93% | 26.05% | 41.15% |

SPML groups were split by system instructions before training. The second evaluation uses [AgentDojo](https://arxiv.org/abs/2406.13352) replies and 100 held-out README files. It excludes InjecAgent because it supplied training examples. These scores measure text classification. Use explicit policy rules to prevent sensitive actions before execution.

### Choose a reply scanner

| `scanner.experimental_classifier` in YAML | Behavior |
|---|---|
| Omitted or `false` | Default pattern checks |
| `true` | Hybrid adds two local word classifiers |
| `combined` | Adds the SPML classifier to the hybrid for experiments |

All inference runs locally. To try the hybrid, add the following key under your existing `scanner` section.

```yaml
scanner:
  experimental_classifier: true
```

### Gateway overhead

In a Windows benchmark with the combined scanner and SQLite logging, median latency for a sequential echo rose from **0.45 ms direct to 2.32 ms through Nodgate**. At eight concurrent calls the gateway processed **665 calls/s**. The test server independently confirmed that neither a denied operation nor a request that timed out waiting for approval reached it.

See the [evaluation guide](bench/gateway.md) for data splits, limitations and timings, or the [pattern scanner benchmark](bench/README.md) for results by attack type.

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
| `nodgate connect --strict` | Stop before writing on unsupported transports, unreadable selected configs or wider project access |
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
npm run demo:review  # interactive local approval demo
npm run bench:gateway # verify execution and time direct vs routed calls
npm run bench        # cache pinned data and score default patterns
npm run bench:metrics # compare scanners on tool replies
npm run train:web    # Python 3 + Node, download and train on SPML
npm run bench:web    # include held-out SPML prompts
```

[ARCHITECTURE.md](ARCHITECTURE.md) walks through every file.

## License

[MIT](LICENSE)

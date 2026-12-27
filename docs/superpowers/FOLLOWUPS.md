# Nodgate — follow-up backlog

Known gaps and next ideas. None block using nodgate today; each is here so it is
not forgotten.

## Not yet tried for real
These are covered by tests against real processes and SDK clients, but have not
been run inside the product they are for.
- **In-client approvals in a real Claude Code session.** Tested with the MCP SDK's
  client; Claude Code's own rendering of the four choices has not been looked at.
- **`nodgate login` beyond one provider.** It works against Apify's hosted server,
  which has dynamic client registration. Servers without it, or with fixed redirect
  ports or extra scopes, need `oauth.client_id` and `oauth.scope`, untested.
- **The dashboard's suggestion cards in a browser.** The script parses and the API
  is tested; nobody has looked at the cards.
- **`connect` for Claude Desktop and Cursor.** Used for real with Claude Code only;
  the other two are tested on files in temp directories.

## Protocol
- **MCP 2026-07-28 is not supported.** The SDK in use speaks protocol versions up
  to 2025-11-25. The newer revision changes the transport model (no long-lived
  sessions); the shared-mode HTTP frontend and the bridge both assume sessions and
  will need rework when the SDK supports it.
- **The audit log does not say which client made a call.** With several clients
  on one gateway, rows from all of them look the same. The client's name is known
  at `initialize` and could be stored.
- **A legacy SSE server still bypasses nodgate.** `connect` leaves it in the
  client config and says so.

## Shared mode
- **The background gateway keeps the environment of the client that started it.**
  A `${VAR}` that only a later client provides is not seen.
- **A change to `servers` needs `nodgate stop`.** Rules hot-reload; the server
  list is read once at startup. `connect` stops the gateway itself; a hand edit
  does not.
- **Writing a client's config while the client runs.** Claude Code rewrites
  `~/.claude.json` as it works, so a `connect` done while it is open can be
  overwritten. The backup is there, and running `connect` again is harmless.
- **An approval whose client has vanished** stays open in the dashboard until it
  is answered there or times out.

## Claude Code hook
- **Fails open by design.** If the hook cannot load the config, the call goes
  ahead under Claude Code's own permissions. Failing closed would lock the user
  out of their editor on a typo; this could be a setting.
- **No rate limits, no result scanning.** The hook sees a call before it runs and
  nothing after. A `PostToolUse` hook could scan results.
- **Start-up cost.** Each call starts a Node process: about 125 ms over Node's own
  start-up on the development machine.
- **Only named secret patterns are checked** on hook calls. The high-entropy
  detector is left out, since shell commands and file contents trip it constantly.

## Correctness / robustness
- **Downstream restart budget is lifetime-cumulative.** `DownstreamManager` never
  resets `restartCounts` on a healthy run, so a server that crashes, self-heals,
  and later crashes again 4× total over the process lifetime is marked `degraded`
  as if stuck in a crash loop. This matters more now that one gateway lives longer.
  Related: `stop()` → immediate `start()` with a stale backoff timer pending could
  double-spawn.
- **Resources and prompts of a server that connects late.** A client is told at
  `initialize` whether the gateway has any. If the only server offering them
  connects afterwards (say, after `nodgate login`), its tools appear at once but its
  resources and prompts need the client to reconnect.
- **Remote servers have no health check.** An HTTP server that goes away after
  startup stays `running`; its calls fail one by one and nothing reconnects.
- **Rate-limit read-vs-write race.** `overLimit` reads the forwarded count before
  `record` writes `forwarded=1`; two concurrent calls can both pass a limit of N.
- **Audit store:** `query()` default 500-row cap (export passes an explicit large
  limit); no runtime enum check on `decision`; no `ts` tiebreaker for
  same-millisecond ordering.
- **`persistAlways` swallows disk-write failures** with `console.error` only, then
  proceeds. It also assumes the file's rule order matches the live config's; a
  hand-edit that has not hot-reloaded yet could put the new rule one place off.
- **`node:sqlite` is still marked experimental on Node 22.** It works, and the
  warning is hidden, but its API could change in a later Node.

## Security hardening (defense-in-depth; not current holes)
- **The injection scanner misses attacks worded as ordinary requests.** `npm run
  bench` puts it at 100% on known phrases and 0% on everything else. More phrases
  would only fit the benchmark; an optional model as a second opinion is the next
  piece of work, scored the same way.
- **Base64 text is flagged only when it contains a known phrase.** Before, any run of
  200 characters was. An ordinary-sounding instruction in base64 now passes, as it
  would in plain text.
- **The secret and tool-definition scanners are unmeasured.** The benchmark covers
  replies only.
- **Each call is judged alone.** There is no session memory, so nodgate cannot
  notice "read untrusted content, then called something that can send data out".
- **Prompt and resource descriptions are not vetted.** The tool guard pins and
  scans tool definitions only. A server can put instructions in a prompt's or a
  resource's description.
- **The starter read-only rule trusts tool names.** `get_*` and friends are
  allowed without asking; a hostile server can name a destructive tool `get_x`.
- **Tool alerts show the new definition, not a diff.** Only the fingerprint of the
  trusted version is stored.
- **Audit redaction only covers pattern-matched secrets.** `secret:high-entropy`
  and `path:*`-flagged values are stored and exported as they are.
- **OAuth tokens and server `env` values are stored in plain files** readable only
  by the user (0600; on Windows, the profile folder's own permissions). The OS
  keychain would be better.

## UX / polish
- Empty `allowed_roots: []` silently skips the path check (same as unset).
- Downstream test prints a `MODULE_NOT_FOUND` stderr stack from a deliberate
  bad-spawn fixture — harmless, but noisy in CI logs.
- `timeout_ms`, `tool_definitions`, `approval_in_client` and remote-server
  settings are YAML-only; the Simple editor does not show them.
- `nodgate disconnect` leaves `nodgate.yaml`, the audit log and stored logins in
  place, and says so; there is no `--purge`.

## Bigger ideas
An optional model-based judge behind the regexes; policy synthesis (propose a
least-privilege policy from the whole audit log, checked with `simulate`);
session awareness and data-flow tracking between tools; hook adapters for other
agents (Cursor, Codex); team mode with shared policy and a central audit log.

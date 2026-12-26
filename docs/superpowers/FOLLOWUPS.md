# Nodgate — follow-up backlog

Known gaps and next ideas. None block using nodgate today; each is here so it is
not forgotten.

## Before anyone else can install it
- **The npm name `nodgate` is taken** by an unrelated package. nodgate needs a name
  it owns (a scoped package, or a different name) before it can be published and
  before the README can offer a one-line install. Until then it runs from a clone,
  and `nodgate import` points the client at that clone by absolute path.
- **One nodgate per client.** Each client that launches nodgate gets its own
  process and its own dashboard port, and the last one to start overwrites
  `~/.nodgate/state.json` (so `nodgate status` reports only that one). A single
  long-lived daemon that every client connects to would fix this.

## Correctness / robustness
- **Downstream restart budget is lifetime-cumulative.** `DownstreamManager` never
  resets `restartCounts` on a healthy run, so a server that crashes, self-heals,
  and later crashes again 4× total over the process lifetime is marked `degraded`
  as if stuck in a crash loop. Needs a consecutive-failure / healthy-uptime window.
  Related: `stop()` → immediate `start()` with a stale backoff timer pending could
  double-spawn.
- **Remote servers have no health check.** An HTTP server that goes away after
  startup stays `running`; its calls fail one by one (`Tool call failed: …`) and
  nothing reconnects or marks it `degraded`.
- **`startGateway` catch doesn't `gateway.server.close()`** if `transport.start()`
  itself throws (gateway is scoped inside the try). Narrow; process is exiting on
  that path anyway.
- **Rate-limit read-vs-write race.** `overLimit` reads the forwarded count before
  `record` writes `forwarded=1`; two concurrent calls can both pass a limit of N.
  Acceptable for a local single-user gateway.
- **Audit store:** `query()` default 500-row cap (export passes an explicit large
  limit); no runtime enum check on `decision`; no `ts` tiebreaker for
  same-millisecond ordering.
- **`persistAlways` swallows disk-write failures** with `console.error` only, then
  proceeds (in-memory `config.policies` is still updated, so the rule applies this
  session). It also assumes the file's rule order matches the live config's; a
  hand-edit that has not hot-reloaded yet could put the new rule one place off.

## Security hardening (defense-in-depth; not current holes)
- **Scanner accuracy is unmeasured.** The secret, injection and tool-definition
  detectors are regex heuristics with no detection or false-positive rate behind
  them. Real web content is likely to trip `injection:zero-width` and
  `injection:base64-blob` often. Run them against a public benchmark (AgentDojo,
  InjecAgent) and tune from the numbers.
- **Each call is judged alone.** There is no session, so nodgate cannot notice
  "read untrusted content, then called something that can send data out".
- **Tool alerts show the new definition, not a diff.** Only the fingerprint of the
  trusted version is stored, so a `changed` alert cannot show what changed. A
  server that generates its descriptions dynamically will alert on every change.
- **Audit redaction only covers pattern-matched secrets.** `secret:high-entropy`
  and `path:*`-flagged values are persisted/exported raw. Consider redacting the
  offending substring for any `secret:`-flagged arg, or document the gap in the
  README threat model.
- **`server.close()` may delay** on lingering keep-alive connections — relevant if
  `nodgate stop` / CLI shutdown ever needs prompt teardown.

## Coverage
- Remote servers authenticate with static headers only: no OAuth login, and the
  legacy SSE transport is not supported (import leaves such servers in the client
  config, where they bypass nodgate).
- Only tools are proxied; a server's resources and prompts are not exposed.
- Empty `allowed_roots: []` silently skips the path check (same as unset); untested.
- Anything outside MCP (the agent's own shell and file tools) is invisible to
  nodgate. A Claude Code `PreToolUse` hook adapter would cover that.

## UX / polish
- `nodgate import`: backup filename uses ms-resolution `Date.now()` (two `--apply`
  runs in the same ms collide).
- Downstream test prints a `MODULE_NOT_FOUND` stderr stack from a deliberate
  bad-spawn fixture — harmless, but noisy in CI logs.
- `overLimit` glob-detection regex treats a literal tool name containing glob
  metacharacters as a pattern; harmless in practice (MCP tool names are
  `[a-z0-9_-]`).
- `timeout_ms`, `tool_definitions` and remote-server settings are YAML-only; the
  Simple editor does not show them.

## Bigger ideas
Policy synthesis (propose a least-privilege policy from the audit log, verified
with `simulate` before applying); LLM- or classifier-based scanning behind the
regexes; team/multi-user mode; MCP elicitation-based approvals; policies on
resources/prompts; data-flow taint tracking between tools; a streamable HTTP
frontend.

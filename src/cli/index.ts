#!/usr/bin/env node
import "./quiet.js";

// `hook` runs before every tool call in the client, so it skips the command parser
// and loads only what a policy decision needs.
if (process.argv[2] === "hook") {
  const { runHookCli } = await import("../hook.js");
  await runHookCli(process.argv.slice(3));
} else {
  await import("./main.js");
}

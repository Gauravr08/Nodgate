import { homedir } from "node:os";
import path from "node:path";

/** Where nodgate keeps its own files (config written by `connect`, state, logs). */
export function nodgateHome(): string {
  return process.env.NODGATE_HOME ?? path.join(homedir(), ".nodgate");
}

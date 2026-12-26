import { EventEmitter } from "node:events";
import type { Tool } from "@modelcontextprotocol/sdk/types.js";
import { fingerprintTool, scanToolDefinition } from "./scanner/tools.js";

export type ToolDefinitionMode = "off" | "warn" | "block";

export interface ToolAlert {
  server: string;
  tool: string;
  /** `suspicious`: never trusted and its definition is flagged. `changed`: differs from the trusted version. */
  kind: "suspicious" | "changed";
  flags: string[];
  description: string;
  fingerprint: string;
  /** True when the tool is being withheld from the agent (mode `block`). */
  blocked: boolean;
}

export interface PinStore {
  toolPin(server: string, tool: string): string | null;
  pinTool(server: string, tool: string, fingerprint: string): void;
}

const MAX_DESCRIPTION = 2000;
const keyOf = (server: string, tool: string): string => `${server}\u0000${tool}`;

/**
 * Trust-on-first-use for tool definitions. A clean definition is pinned the first
 * time it is seen; after that, any change to it — or a flagged definition that was
 * never trusted — raises an alert until the user trusts that exact version.
 * In `block` mode the tool is withheld meanwhile, so the agent never reads it.
 */
export class ToolGuard extends EventEmitter {
  private current = new Map<string, ToolAlert>();
  private announced = new Set<string>(); // one "alert" event per tool version, not per refresh

  constructor(private pins: PinStore, private mode: () => ToolDefinitionMode) {
    super();
  }

  /** Checks one server's current tool list and returns the tools the agent may see. */
  inspect(server: string, tools: Tool[]): Tool[] {
    for (const k of [...this.current.keys()]) {
      if (k.startsWith(`${server}\u0000`)) this.current.delete(k);
    }
    const mode = this.mode();
    if (mode === "off") return tools;

    const exposed: Tool[] = [];
    for (const tool of tools) {
      const fingerprint = fingerprintTool(tool);
      const pinned = this.pins.toolPin(server, tool.name);
      if (pinned === fingerprint) {
        exposed.push(tool);
        continue;
      }
      const flags = scanToolDefinition(tool);
      if (pinned === null && flags.length === 0) {
        this.pins.pinTool(server, tool.name, fingerprint);
        exposed.push(tool);
        continue;
      }
      const alert: ToolAlert = {
        server,
        tool: tool.name,
        kind: pinned === null ? "suspicious" : "changed",
        flags,
        description: (tool.description ?? "").slice(0, MAX_DESCRIPTION),
        fingerprint,
        blocked: mode === "block",
      };
      const key = keyOf(server, tool.name);
      this.current.set(key, alert);
      if (!this.announced.has(`${key}\u0000${fingerprint}`)) {
        this.announced.add(`${key}\u0000${fingerprint}`);
        this.emit("alert", alert);
      }
      if (!alert.blocked) exposed.push(tool);
    }
    return exposed;
  }

  alerts(): ToolAlert[] {
    return [...this.current.values()];
  }

  /** Pins the version behind an open alert. False if there is no such alert. */
  trust(server: string, tool: string): boolean {
    const key = keyOf(server, tool);
    const alert = this.current.get(key);
    if (!alert) return false;
    this.pins.pinTool(server, tool, alert.fingerprint);
    this.current.delete(key);
    return true;
  }
}

export function describeAlert(a: ToolAlert): string {
  const what =
    a.kind === "changed"
      ? "changed its definition since you trusted it"
      : `has a suspicious definition (${a.flags.join(", ")})`;
  const state = a.blocked ? "hidden from the agent until you trust it" : "still visible to the agent";
  return `tool ${a.server}/${a.tool} ${what} — ${state}`;
}

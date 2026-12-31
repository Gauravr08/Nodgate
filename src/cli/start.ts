import { randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import { loadConfig } from "../config/load.js";
import type { NodgateConfig } from "../config/schema.js";
import { AuditStore } from "../audit/store.js";
import { ApprovalManager } from "../approval/manager.js";
import { DownstreamManager } from "../downstream/manager.js";
import { ToolRegistry } from "../registry.js";
import { Gateway } from "../gateway.js";
import { startDashboard, type DashboardHandle } from "../dashboard/server.js";
import { createHttpFrontend, type HttpFrontend } from "../frontend/http.js";
import { nodgateHome } from "../home.js";
import { notifyPending } from "../notify.js";
import { ToolGuard, describeAlert, type ToolAlert } from "../toolguard.js";

export interface RunningGateway {
  dashboardPort: number;
  close(): Promise<void>;
}

export function stateFilePath(): string {
  return process.env.NODGATE_STATE_FILE ?? path.join(nodgateHome(), "state.json");
}

export function watchPolicies(
  configPath: string,
  live: NodgateConfig,
  onWarning: (msg: string) => void,
  onReload?: () => void,
): () => void {
  let timer: NodeJS.Timeout | null = null;
  // Capture the baseline synchronously. Native file events can miss an immediate
  // edit on macOS or stay attached to an old inode after an editor replaces it.
  const snapshot = () => {
    try { return readFileSync(configPath, "utf8"); }
    catch { return null; }
  };
  let previous = snapshot();
  const watcher = setInterval(() => {
    const current = snapshot();
    if (current === previous) return;
    previous = current;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      try {
        const next = loadConfig(configPath);
        live.policies = next.policies;
        live.limits = next.limits;
        live.defaults = next.defaults;
        live.scanner = next.scanner;
        live.approval_in_client = next.approval_in_client;
        console.error("[nodgate] policies reloaded");
        onReload?.();
      } catch (e) {
        const msg = `config reload failed, keeping last-good policies: ${(e as Error).message}`;
        console.error(`[nodgate] ${msg}`);
        onWarning(msg);
      }
    }, 200);
  }, 500);
  return () => {
    if (timer) clearTimeout(timer);
    clearInterval(watcher);
  };
}

/** Everything a gateway is, before any client is attached to it. */
export interface Core {
  config: NodgateConfig;
  gateway: Gateway;
  dashboardPort: number;
  /** Present when the gateway also listens for clients over HTTP (shared mode). */
  http?: HttpFrontend & { token: string };
  close(): Promise<void>;
}

/**
 * Starts downstream servers, the policy pipeline and the dashboard. `shared` adds
 * the HTTP entry point at /mcp, reporting its session count to `onSessions`.
 */
export async function startCore(
  configPath: string,
  shared?: { onSessions(count: number): void; onStop?(): void },
): Promise<Core> {
  const config = loadConfig(configPath);

  const audit = new AuditStore(config.audit.db_path);
  const retentionMs = config.audit.retention_days * 86_400_000;
  const approvals = new ApprovalManager(config.approval_timeout_ms);
  const downstream = new DownstreamManager(config.servers);
  let purgeTimer: NodeJS.Timeout | undefined;
  let dash: DashboardHandle | undefined;
  let stopWatch: (() => void) | undefined;
  let http: (HttpFrontend & { token: string }) | undefined;

  try {
    audit.purgeOlderThan(Date.now() - retentionMs);
    purgeTimer = setInterval(() => audit.purgeOlderThan(Date.now() - retentionMs), 3_600_000);
    purgeTimer.unref();

    approvals.on("pending", notifyPending);

    await downstream.start();

    const registry = new ToolRegistry();
    // Reads the mode from the live config so a hot-reloaded change takes effect.
    const toolGuard = new ToolGuard(audit, () => config.scanner.tool_definitions);
    toolGuard.on("alert", (a: ToolAlert) => {
      console.error(`[nodgate] ${describeAlert(a)}`);
      dash?.broadcast("warning", { message: describeAlert(a) });
    });
    const gateway = new Gateway({
      config, configPath, downstream, registry, approvals, audit, toolGuard,
      dashboardUrl: () => (dash ? `http://127.0.0.1:${dash.port}` : undefined),
    });
    await gateway.refreshTools();

    if (shared) {
      const token = randomBytes(32).toString("hex");
      http = { ...createHttpFrontend(gateway, token, { onCount: shared.onSessions, onStop: shared.onStop }), token };
    }

    dash = await startDashboard(
      {
        approvals, audit, configPath, registry,
        tools: { alerts: () => toolGuard.alerts(), trust: (server, tool) => gateway.trustTool(server, tool) },
        mcp: http?.handle,
      },
      config.dashboard.port,
    );
    console.error(`[nodgate] dashboard: http://127.0.0.1:${dash.port}`);

    let guardMode = config.scanner.tool_definitions;
    stopWatch = watchPolicies(
      configPath,
      config,
      (msg) => dash!.broadcast("warning", { message: msg }),
      () => {
        // Re-vet the tools only when the mode changed, so an ordinary policy edit
        // does not make the agent re-list its tools.
        if (config.scanner.tool_definitions === guardMode) return;
        guardMode = config.scanner.tool_definitions;
        void gateway.refreshTools(true);
      },
    );

    let closed = false;
    const close = async (): Promise<void> => {
      if (closed) return;
      closed = true;
      clearInterval(purgeTimer);
      stopWatch!();
      await http?.close();
      await dash!.close();
      await downstream.stop();
      audit.close();
    };
    return { config, gateway, dashboardPort: dash.port, http, close };
  } catch (e) {
    if (purgeTimer) clearInterval(purgeTimer);
    stopWatch?.();
    await dash?.close().catch(() => {});
    await downstream.stop().catch(() => {});
    audit.close();
    throw e;
  }
}

/** A gateway for one client, talking over stdio (or an injected transport, in tests). */
export async function startGateway(
  configPath: string,
  frontendTransport?: Transport,
  onFrontendClose?: () => void,
): Promise<RunningGateway> {
  const core = await startCore(configPath);
  let closed = false;
  const close = async (): Promise<void> => {
    if (closed) return;
    closed = true;
    rmSync(stateFilePath(), { force: true });
    await session.close().catch(() => {});
    await core.close();
  };

  // When the agent (our stdio parent, or an injected transport) disconnects,
  // tear everything down so we don't orphan child processes / hold the port.
  const session = core.gateway.createSession(() => {
    void close().then(() => onFrontendClose?.());
  });
  try {
    await session.connect(frontendTransport ?? new StdioServerTransport());
  } catch (e) {
    await core.close();
    throw e;
  }
  console.error(`[nodgate] gateway ready (${Object.keys(core.config.servers).length} downstream servers)`);

  try {
    mkdirSync(path.dirname(stateFilePath()), { recursive: true });
    writeFileSync(
      stateFilePath(),
      JSON.stringify({ pid: process.pid, dashboardPort: core.dashboardPort, startedTs: Date.now() }),
    );
  } catch (e) {
    console.error(`[nodgate] could not write state file: ${(e as Error).message}`);
  }
  return { dashboardPort: core.dashboardPort, close };
}

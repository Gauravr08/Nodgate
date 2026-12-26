import { randomUUID, timingSafeEqual } from "node:crypto";
import type http from "node:http";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { Gateway } from "../gateway.js";

// The gateway as a Streamable HTTP MCP server on localhost, so several clients can
// share one gateway process. The dashboard's HTTP server routes /mcp here after its
// own Host-header check.
//
// Anything on this machine can reach a localhost port, and so can a web page in the
// user's browser. Two checks keep both out: a bearer token that only processes able
// to read the user's state file know, and a refusal of any request carrying an Origin
// header, which browsers always attach to cross-site requests and MCP clients never do.

/** How long a session may go without its event stream before it is taken for dead. */
const REAP_MS = 10_000;

export interface HttpFrontend {
  handle(req: http.IncomingMessage, res: http.ServerResponse): Promise<void>;
  count(): number;
  close(): Promise<void>;
}

interface Entry {
  transport: StreamableHTTPServerTransport;
  streams: number;
  reap?: NodeJS.Timeout;
}

function refuse(res: http.ServerResponse, status: number, message: string): void {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify({ jsonrpc: "2.0", error: { code: -32000, message }, id: null }));
}

export interface HttpFrontendOptions {
  /** Told the number of connected clients each time it changes. */
  onCount?: (sessions: number) => void;
  /** Called when `nodgate stop` asks the gateway to exit. */
  onStop?: () => void;
  reapMs?: number;
}

export function createHttpFrontend(gateway: Gateway, token: string, opts: HttpFrontendOptions = {}): HttpFrontend {
  const onCount = opts.onCount ?? (() => {});
  const reapMs = opts.reapMs ?? REAP_MS;
  const sessions = new Map<string, Entry>();
  const expected = Buffer.from(`Bearer ${token}`);
  const authorized = (header: string | undefined): boolean => {
    const got = Buffer.from(header ?? "");
    return got.length === expected.length && timingSafeEqual(got, expected);
  };

  async function open(): Promise<Entry> {
    const entry: Entry = {
      streams: 0,
      transport: new StreamableHTTPServerTransport({
        sessionIdGenerator: () => randomUUID(),
        onsessioninitialized: (id) => {
          sessions.set(id, entry);
          onCount(sessions.size);
        },
      }),
    };
    const session = gateway.createSession(() => {
      clearTimeout(entry.reap);
      const id = entry.transport.sessionId;
      if (id !== undefined && sessions.delete(id)) onCount(sessions.size);
    });
    await session.connect(entry.transport);
    return entry;
  }

  async function handle(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    if (req.headers.origin !== undefined) return refuse(res, 403, "requests from a browser are not accepted");
    if (!authorized(req.headers.authorization)) return refuse(res, 401, "missing or wrong token");

    // `nodgate stop`: not an MCP message, but it needs the same two checks.
    if (req.method === "DELETE" && req.headers["x-nodgate-stop"] !== undefined) {
      res.writeHead(202).end();
      opts.onStop?.();
      return;
    }

    const id = req.headers["mcp-session-id"];
    let entry = typeof id === "string" ? sessions.get(id) : undefined;
    if (entry === undefined) {
      // 404 tells a client its session is gone (the gateway restarted) and to start a new one.
      if (id !== undefined) return refuse(res, 404, "unknown session");
      if (req.method !== "POST") return refuse(res, 400, "start a session with an initialize request");
      entry = await open();
    }

    if (req.method === "GET") {
      // The event stream is how a client receives approval questions, and its closing
      // is the only sign of a client that died without saying goodbye.
      const live = entry;
      live.streams++;
      clearTimeout(live.reap);
      res.on("close", () => {
        live.streams--;
        if (live.streams > 0) return;
        live.reap = setTimeout(() => void live.transport.close(), reapMs);
        live.reap.unref?.();
      });
    }
    await entry.transport.handleRequest(req, res);
  }

  return {
    handle,
    count: () => sessions.size,
    close: async () => {
      await Promise.all([...sessions.values()].map((e) => e.transport.close().catch(() => {})));
    },
  };
}

import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { auth, type OAuthClientProvider } from "@modelcontextprotocol/sdk/client/auth.js";
import type {
  OAuthClientInformationMixed,
  OAuthClientMetadata,
  OAuthTokens,
} from "@modelcontextprotocol/sdk/shared/auth.js";
import { loadConfig } from "./config/load.js";
import { nodgateHome } from "./home.js";

// OAuth for remote MCP servers. `nodgate login <server>` runs the browser flow once
// and stores the tokens; the gateway then connects with them and refreshes them on
// its own. The protocol work (discovery, client registration, PKCE, token exchange
// and refresh) is the MCP SDK's; this file supplies storage and the browser round trip.

interface Stored {
  client?: OAuthClientInformationMixed;
  /** The redirect URL `client` was registered with: a login on another port must register again. */
  redirect?: string;
  tokens?: OAuthTokens;
  verifier?: string;
}

/** Tokens are stored per server URL, so renaming a server in nodgate.yaml keeps its login. */
export function oauthStorePath(serverUrl: string): string {
  const key = createHash("sha256").update(serverUrl).digest("hex").slice(0, 16);
  return path.join(nodgateHome(), "oauth", `${key}.json`);
}

export function hasLogin(serverUrl: string): boolean {
  return existsSync(oauthStorePath(serverUrl));
}

/** The access token on file for a server, if any: a new value means someone has just logged in. */
export function storedAccessToken(serverUrl: string): string | undefined {
  try {
    return (JSON.parse(readFileSync(oauthStorePath(serverUrl), "utf8")) as Stored).tokens?.access_token;
  } catch {
    return undefined; // no login, or the file is being written right now
  }
}

export interface OAuthOptions {
  /** A client id registered with the server by hand, for servers without dynamic registration. */
  clientId?: string;
  scope?: string;
  /** Where the browser is sent back to. Absent while the gateway runs: it never opens a browser. */
  redirectUrl?: string;
  /** Receives the page the user must visit. Absent while the gateway runs. */
  onRedirect?: (url: URL) => void;
  /** Named in the error when a login is needed but cannot be started. */
  serverName?: string;
}

export class FileOAuthProvider implements OAuthClientProvider {
  private readonly stateValue = randomBytes(16).toString("hex");

  constructor(private file: string, private opts: OAuthOptions = {}) {}

  private read(): Stored {
    try {
      return JSON.parse(readFileSync(this.file, "utf8")) as Stored;
    } catch {
      return {};
    }
  }

  private write(next: Stored): void {
    mkdirSync(path.dirname(this.file), { recursive: true });
    writeFileSync(this.file, JSON.stringify(next, null, 2), { mode: 0o600 });
    try {
      chmodSync(this.file, 0o600);
    } catch {
      // best effort (no-op on Windows)
    }
  }

  get redirectUrl(): string | undefined {
    return this.opts.redirectUrl ?? this.read().redirect;
  }

  get clientMetadata(): OAuthClientMetadata {
    return {
      client_name: "nodgate",
      redirect_uris: this.redirectUrl ? [this.redirectUrl] : [],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
      ...(this.opts.scope ? { scope: this.opts.scope } : {}),
    };
  }

  state(): string {
    return this.stateValue;
  }

  clientInformation(): OAuthClientInformationMixed | undefined {
    if (this.opts.clientId) return { client_id: this.opts.clientId };
    const s = this.read();
    return s.redirect === this.redirectUrl ? s.client : undefined;
  }

  saveClientInformation(client: OAuthClientInformationMixed): void {
    this.write({ ...this.read(), client, redirect: this.redirectUrl });
  }

  tokens(): OAuthTokens | undefined {
    return this.read().tokens;
  }

  saveTokens(tokens: OAuthTokens): void {
    this.write({ ...this.read(), tokens, redirect: this.redirectUrl });
  }

  redirectToAuthorization(url: URL): void {
    if (!this.opts.onRedirect) {
      throw new Error(`login needed: run \`nodgate login ${this.opts.serverName ?? "<server>"}\``);
    }
    this.opts.onRedirect(url);
  }

  saveCodeVerifier(verifier: string): void {
    this.write({ ...this.read(), verifier });
  }

  codeVerifier(): string {
    const v = this.read().verifier;
    if (!v) throw new Error("no login in progress");
    return v;
  }

  invalidateCredentials(scope: "all" | "client" | "tokens" | "verifier" | "discovery"): void {
    const s = this.read();
    if (scope === "all" || scope === "client") delete s.client;
    if (scope === "all" || scope === "tokens") delete s.tokens;
    if (scope === "all" || scope === "verifier") delete s.verifier;
    this.write(s);
  }
}

function openBrowser(url: string): void {
  const [cmd, args] =
    process.platform === "win32" ? ["rundll32", ["url.dll,FileProtocolHandler", url]]
    : process.platform === "darwin" ? ["open", [url]]
    : ["xdg-open", [url]];
  try {
    spawn(cmd as string, args as string[], { stdio: "ignore", detached: true }).on("error", () => {}).unref();
  } catch {
    // the address is printed as well, so the user can open it by hand
  }
}

const CALLBACK_PORT = 9988;
const LOGIN_TIMEOUT_MS = 300_000;

function listen(server: http.Server, preferred: number): Promise<number> {
  return new Promise((resolve, reject) => {
    const attempt = (port: number): void => {
      server.once("error", (e: NodeJS.ErrnoException) => {
        if (e.code === "EADDRINUSE" && port < preferred + 20 && preferred !== 0) attempt(port + 1);
        else reject(e);
      });
      server.listen(port, "127.0.0.1", () => resolve((server.address() as AddressInfo).port));
    };
    attempt(preferred);
  });
}

export interface LoginOptions {
  configPath: string;
  server: string;
  /** Opens the authorization page (default: the system browser). */
  open?: (url: string) => void | Promise<void>;
  port?: number;
  timeoutMs?: number;
  log?: (msg: string) => void;
}

/** Signs in to one remote server and stores its tokens. Resolves false, with a message logged, when it cannot. */
export async function runLogin(opts: LoginOptions): Promise<boolean> {
  const log = opts.log ?? ((m: string) => console.error(`[nodgate] ${m}`));
  let cfg;
  try {
    cfg = loadConfig(opts.configPath);
  } catch (e) {
    log((e as Error).message);
    return false;
  }
  const server = cfg.servers[opts.server];
  if (!server) {
    log(`no server named ${opts.server} in ${opts.configPath} (it has: ${Object.keys(cfg.servers).join(", ") || "none"})`);
    return false;
  }
  if (server.url === undefined) {
    log(`${opts.server} is a local command, not a remote server: there is nothing to log in to`);
    return false;
  }

  let finish: (v: { code?: string; error?: string }) => void = () => {};
  const callback = new Promise<{ code?: string; error?: string }>((resolve) => { finish = resolve; });
  let provider: FileOAuthProvider;
  const web = http.createServer((req, res) => {
    const u = new URL(req.url ?? "/", "http://127.0.0.1");
    if (u.pathname !== "/callback") {
      res.writeHead(404).end();
      return;
    }
    const error = u.searchParams.get("error");
    const code = u.searchParams.get("code");
    // `state` ties the reply to this login: without it any page could feed us a code.
    const ok = !error && code !== null && u.searchParams.get("state") === provider.state();
    res.writeHead(ok ? 200 : 400, { "content-type": "text/html; charset=utf-8" });
    res.end(`<!doctype html><meta charset="utf-8"><title>nodgate</title><body style="font:16px system-ui;margin:3rem">${
      ok ? "Signed in. You can close this tab and go back to the terminal." : "Sign-in failed. Go back to the terminal for details."
    }</body>`);
    finish(ok ? { code: code! } : { error: error ?? "the reply did not match this login" });
  });

  let port: number;
  try {
    port = await listen(web, opts.port ?? CALLBACK_PORT);
  } catch (e) {
    log(`could not open a local port for the sign-in reply: ${(e as Error).message}`);
    return false;
  }
  let authUrl: URL | undefined;
  provider = new FileOAuthProvider(oauthStorePath(server.url), {
    clientId: server.oauth?.client_id,
    scope: server.oauth?.scope,
    redirectUrl: `http://127.0.0.1:${port}/callback`,
    onRedirect: (url) => { authUrl = url; },
    serverName: opts.server,
  });

  let timer: NodeJS.Timeout | undefined;
  try {
    const scope = server.oauth?.scope;
    if ((await auth(provider, { serverUrl: server.url, scope })) === "AUTHORIZED") {
      log(`${opts.server}: already signed in`);
      return true;
    }
    if (!authUrl) throw new Error("the server did not give a sign-in page");
    log(`${opts.server}: opening the sign-in page. If no browser opens, visit:\n  ${authUrl.href}`);
    await (opts.open ?? openBrowser)(authUrl.href);
    const timeout = new Promise<{ code?: string; error?: string }>((resolve) => {
      timer = setTimeout(() => resolve({ error: "nobody finished signing in in time" }), opts.timeoutMs ?? LOGIN_TIMEOUT_MS);
    });
    const reply = await Promise.race([callback, timeout]);
    if (reply.code === undefined) throw new Error(reply.error);
    if ((await auth(provider, { serverUrl: server.url, authorizationCode: reply.code, scope })) !== "AUTHORIZED") {
      throw new Error("the server did not accept the sign-in");
    }
    log(`${opts.server}: signed in. A running gateway connects with the new login by itself in a few seconds`);
    return true;
  } catch (e) {
    log(`${opts.server}: sign-in failed: ${(e as Error).message}`);
    return false;
  } finally {
    clearTimeout(timer);
    web.closeAllConnections();
    web.close();
  }
}

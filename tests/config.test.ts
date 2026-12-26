import { describe, it, expect, beforeEach } from "vitest";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir, homedir } from "node:os";
import path from "node:path";
import { loadConfig, ConfigError, expandHome, parseConfigText } from "../src/config/load.js";

let dir: string;
beforeEach(() => { dir = mkdtempSync(path.join(tmpdir(), "nodgate-")); });

const write = (yaml: string) => {
  const p = path.join(dir, "nodgate.yaml");
  writeFileSync(p, yaml);
  return p;
};

describe("loadConfig", () => {
  it("parses a full config and applies defaults", () => {
    process.env.TEST_TOKEN = "tok123";
    const cfg = loadConfig(write(`
servers:
  github:
    command: npx
    args: ["-y", "@modelcontextprotocol/server-github"]
    env: { GITHUB_TOKEN: "\${TEST_TOKEN}" }
policies:
  - match: { server: github, tool: "get_*" }
    action: allow
`));
    expect(cfg.servers.github.env.GITHUB_TOKEN).toBe("tok123");
    expect(cfg.defaults.action).toBe("approve");
    expect(cfg.approval_timeout_ms).toBe(120000);
    expect(cfg.dashboard.port).toBe(9977);
    expect(cfg.audit.retention_days).toBe(30);
    expect(cfg.audit.db_path).toBe(path.join(homedir(), ".nodgate/audit.db"));
    expect(cfg.policies).toHaveLength(1);
  });

  it("throws ConfigError on invalid YAML with location info", () => {
    expect(() => loadConfig(write("servers:\n  bad: [unclosed")))
      .toThrowError(ConfigError);
  });

  it("throws ConfigError on schema violation naming the path", () => {
    expect(() => loadConfig(write("policies:\n  - match: {}\n    action: explode")))
      .toThrowError(/policies.0.action/);
  });

  it("throws ConfigError on unset env var", () => {
    expect(() => loadConfig(write(`
servers:
  x: { command: node, env: { K: "\${NODGATE_NO_SUCH_VAR}" } }
`))).toThrowError(/NODGATE_NO_SUCH_VAR/);
  });
});

describe("remote servers", () => {
  it("accepts a url server and expands env vars in its url and headers", () => {
    process.env.TEST_REMOTE_TOKEN = "s3cr3t";
    process.env.TEST_REMOTE_HOST = "mcp.example.com";
    const cfg = loadConfig(write(`
servers:
  hosted:
    url: "https://\${TEST_REMOTE_HOST}/mcp"
    headers: { Authorization: "Bearer \${TEST_REMOTE_TOKEN}" }
    timeout_ms: 900000
`));
    expect(cfg.servers.hosted.url).toBe("https://mcp.example.com/mcp");
    expect(cfg.servers.hosted.headers).toEqual({ Authorization: "Bearer s3cr3t" });
    expect(cfg.servers.hosted.timeout_ms).toBe(900000);
    expect(cfg.servers.hosted.command).toBeUndefined();
  });

  it("rejects a server with both, or neither, of command and url — naming the server", () => {
    expect(() => loadConfig(write("servers:\n  x: { command: node, url: \"https://a.example\" }\n")))
      .toThrowError(/servers\.x: set exactly one of/);
    expect(() => loadConfig(write("servers:\n  x: { args: [a] }\n"))).toThrowError(/servers\.x: set exactly one of/);
  });

  it("rejects a url that is not http(s)", () => {
    expect(() => loadConfig(write("servers:\n  x: { url: \"file:///etc/passwd\" }\n")))
      .toThrowError(/servers\.x\.url: must start with http/);
  });
});

describe("resolveServerEnv: false", () => {
  it("loads a config whose server tokens are not set in this shell, leaving them unexpanded", () => {
    const yaml = `
servers:
  hosted:
    url: "https://mcp.example.com/mcp"
    headers: { Authorization: "Bearer \${NODGATE_NO_SUCH_VAR}" }
  local: { command: node, env: { K: "\${NODGATE_NO_SUCH_VAR}" } }
policies:
  - match: { server: hosted }
    action: allow
`;
    expect(() => loadConfig(write(yaml))).toThrowError(/NODGATE_NO_SUCH_VAR/);
    const cfg = loadConfig(write(yaml), { resolveServerEnv: false });
    expect(cfg.policies).toHaveLength(1);
    expect(cfg.servers.hosted.headers!.Authorization).toBe("Bearer \${NODGATE_NO_SUCH_VAR}");
  });
});

describe("scanner.tool_definitions", () => {
  it("defaults to warn, with or without a scanner block", () => {
    expect(loadConfig(write("policies: []\n")).scanner.tool_definitions).toBe("warn");
    expect(loadConfig(write("scanner:\n  allowed_roots: [\"/tmp\"]\n")).scanner.tool_definitions).toBe("warn");
  });
  it("accepts block and rejects unknown modes", () => {
    expect(loadConfig(write("scanner: { tool_definitions: block }\n")).scanner.tool_definitions).toBe("block");
    expect(() => loadConfig(write("scanner: { tool_definitions: maybe }\n"))).toThrowError(/scanner.tool_definitions/);
  });
});

describe("expandHome", () => {
  it("expands ~/", () => {
    expect(expandHome("~/x")).toBe(path.join(homedir(), "x"));
    expect(expandHome("/abs/x")).toBe("/abs/x");
  });
});

describe("NODGATE_HOME", () => {
  it("moves the default audit log, and leaves an explicit path alone", () => {
    const prev = process.env.NODGATE_HOME;
    process.env.NODGATE_HOME = path.join(tmpdir(), "nodgate-elsewhere");
    try {
      expect(parseConfigText("servers: {}\n", "t").audit.db_path).toBe(path.join(tmpdir(), "nodgate-elsewhere", "audit.db"));
      expect(parseConfigText("servers: {}\naudit: { db_path: /data/a.db }\n", "t").audit.db_path).toBe("/data/a.db");
    } finally {
      if (prev === undefined) delete process.env.NODGATE_HOME;
      else process.env.NODGATE_HOME = prev;
    }
  });
});

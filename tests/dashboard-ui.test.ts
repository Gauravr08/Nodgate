// Runs the real dashboard page against the real server, so what a key press does is
// checked by what the approval manager was told.
import { describe, it, expect, afterEach, vi } from "vitest";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { JSDOM, VirtualConsole } from "jsdom";
import { startDashboard } from "../src/dashboard/server.js";
import { ApprovalManager } from "../src/approval/manager.js";
import { AuditStore } from "../src/audit/store.js";

const CONFIG = `servers:
  github: { command: node, args: [ x.mjs ] }
defaults: { action: approve }
policies:
  - match: { server: github, tool: "delete_*" }
    action: deny
`;

const cleanups: Array<() => unknown> = [];
afterEach(async () => {
  for (const c of cleanups.splice(0).reverse()) await c();
});

async function open(tools: string[] = []) {
  const configPath = join(mkdtempSync(join(tmpdir(), "nodgate-ui-")), "nodgate.yaml");
  writeFileSync(configPath, CONFIG);
  const approvals = new ApprovalManager(60_000);
  const audit = new AuditStore(":memory:");
  audit.insert({
    id: "row-1", ts: Date.now(), server: "github", tool: "list_issues", argsJson: "{}", decision: "allow",
    ruleIndex: null, ruleJson: null, reason: "default action", policyDecision: "allow", flags: [], forwarded: true,
    approvalActor: null, approvalMs: null, resultBytes: 2, durationMs: 1, error: null,
  });
  const answered: Record<string, boolean> = {};
  const calls = Object.fromEntries(tools.map((tool) => {
    const { record, outcome } = approvals.open({ server: "github", tool, args: { tool }, flags: [], phase: "call" });
    void outcome.then((o) => { answered[tool] = o.approved; });
    return [tool, record.id];
  }));
  const server = await startDashboard({ approvals, audit, configPath }, 0);
  const url = `http://127.0.0.1:${server.port}/`;

  const errors: unknown[] = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on("jsdomError", (e) => errors.push(e));
  const offScreen = new Set<string>(); // jsdom has no layout, so tests say which calls are out of view
  const dom = new JSDOM(await (await fetch(url)).text(), {
    url, runScripts: "dangerously", virtualConsole,
    beforeParse(w: any) {
      w.fetch = (path: string, init?: RequestInit) => fetch(new URL(path, url), init);
      w.EventSource = class { addEventListener() {} };
      w.matchMedia = () => ({ matches: false });
      w.Element.prototype.scrollIntoView = function () { offScreen.delete(this.getAttribute("data-id")); };
      w.Element.prototype.getBoundingClientRect = function () {
        if (this.id === "live") return { top: 0, bottom: 700 };
        const id = this.closest("[data-id]")?.getAttribute("data-id");
        return offScreen.has(id) ? { top: 1200, bottom: 1230 } : { top: 100, bottom: 130 };
      };
    },
  });
  const { window } = dom as any;
  cleanups.push(() => audit.close(), () => server.close(), () => window.close());
  const $ = (sel: string) => window.document.querySelector(sel);
  await vi.waitFor(() => expect(window.document.querySelectorAll(".pending-card")).toHaveLength(tools.length));

  return {
    window, $, approvals, answered, calls, offScreen, errors, url,
    press: (key: string, init = {}) =>
      (window.document.activeElement ?? window.document.body)
        .dispatchEvent(new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init })),
    selected: () => $(".is-selected .pcard-title")?.textContent ?? null,
    refresh: () => window.eval("refresh()") as Promise<void>,
    settle: () => new Promise((r) => setTimeout(r, 60)),
    async showPolicy() {
      $("#tab-policy").click();
      await vi.waitFor(() => expect($(".rule-row")).not.toBeNull());
    },
  };
}

describe("approval shortcuts", () => {
  it("answers the selected call", async () => {
    const p = await open(["read_a", "merge_b"]);
    p.press("j"); p.press("j"); p.press("a");
    await vi.waitFor(() => expect(p.answered).toEqual({ merge_b: true }));
    await vi.waitFor(() => expect(p.selected()).toBeNull());
    p.press("j"); p.press("d");
    await vi.waitFor(() => expect(p.answered).toEqual({ merge_b: true, read_a: false }));
    expect(p.errors).toEqual([]);
  });

  it("does nothing until a call is selected", async () => {
    const p = await open(["delete_repo"]);
    p.press("a"); p.press("d");
    await p.settle();
    expect(p.answered).toEqual({});
    expect(p.$("#toasts").textContent).toContain("select it first");
  });

  it("does not move to the next call when the selected one is answered elsewhere", async () => {
    const p = await open(["read_safe", "delete_repo"]);
    p.press("j");
    expect(p.selected()).toBe("github/read_safe");
    p.approvals.resolve(p.calls.read_safe, "deny");
    await p.refresh();
    expect(p.selected()).toBeNull();
    p.press("a");
    await p.settle();
    expect(p.answered).toEqual({ read_safe: false });
  });

  it("cannot answer a different call while the page is behind", async () => {
    const p = await open(["read_safe", "delete_repo"]);
    p.press("j");
    p.approvals.resolve(p.calls.read_safe, "deny"); // the page has not heard about it yet
    p.press("a");
    await p.settle();
    expect(p.answered).toEqual({ read_safe: false });
  });

  it("ignores a key that is being held down", async () => {
    const p = await open(["one", "two"]);
    p.press("j");
    p.press("a", { repeat: true });
    await p.settle();
    expect(p.answered).toEqual({});
  });

  it("is off while the shortcuts window or a call's details cover the page", async () => {
    const p = await open(["delete_repo"]);
    p.press("j");
    p.press("?");
    expect(p.$("#kbd-modal").hidden).toBe(false);
    p.press("a");
    p.press("Escape");
    await vi.waitFor(() => expect(p.$("#audit-recent tr.row")).not.toBeNull());
    p.$("#audit-recent tr.row").click();
    expect(p.$("#drawer").classList.contains("open")).toBe(true);
    p.press("a");
    await p.settle();
    expect(p.answered).toEqual({});
    p.press("Escape");
    p.press("a");
    await vi.waitFor(() => expect(p.answered).toEqual({ delete_repo: true }));
  });

  it("shows an off-screen call before answering it", async () => {
    const p = await open(["delete_repo"]);
    p.press("j");
    p.offScreen.add(p.calls.delete_repo); // scrolled away
    p.press("a");
    await p.settle();
    expect(p.answered).toEqual({});
    p.press("a");
    await vi.waitFor(() => expect(p.answered).toEqual({ delete_repo: true }));
  });

  it("leaves waiting cards in place on a refresh", async () => {
    const p = await open(["one", "two"]);
    const two = p.$(`[data-id="${p.calls.two}"]`);
    two.querySelector(".code").scrollTop = 150;
    two.querySelector('[data-act="deny"]').focus();
    p.approvals.resolve(p.calls.one, "approve");
    await p.refresh();
    expect(p.$(".pending-card")).toBe(two);
    expect(two.querySelector(".code").scrollTop).toBe(150);
    expect(p.window.document.activeElement.getAttribute("data-act")).toBe("deny");
  });
});

describe("policy page", () => {
  it("previews a config that has no scanner section", async () => {
    const p = await open();
    await p.showPolicy();
    p.$("#preview").click();
    await vi.waitFor(() => expect(p.$("#presult").textContent).toContain("What would have changed"));
    expect(p.$("#pmsg").textContent).toBe("");
    expect(p.$("#apply").disabled).toBe(false);
  });

  it("opens a rule with a real button and keeps focus on it", async () => {
    const p = await open();
    await p.showPolicy();
    const btn = p.$("#p0-toggle");
    expect(btn.tagName).toBe("BUTTON");
    expect(btn.getAttribute("aria-expanded")).toBe("false");
    btn.focus();
    btn.click();
    expect(p.$(".rule-editor")).not.toBeNull();
    expect(p.window.document.activeElement.id).toBe("p0-toggle");
    expect(p.$("#p0-toggle").getAttribute("aria-expanded")).toBe("true");
    p.$("#p0-toggle").click();
    expect(p.$(".rule-editor")).toBeNull();
  });

  it("drags a rule by its handle only", async () => {
    const p = await open();
    await p.showPolicy();
    expect(p.$("#simple").querySelectorAll('[draggable="true"]')).toHaveLength(1);
    expect(p.$(".drag-handle").getAttribute("draggable")).toBe("true");
  });
});

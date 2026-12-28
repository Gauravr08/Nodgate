// NOTE: this file is a TS template literal. Keep the markup free of backticks,
// dollar-brace sequences and backslashes so nothing needs escaping.
export const DASHBOARD_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>nodgate</title>
<meta name="description" content="Local security gateway dashboard for inspecting MCP tool calls, approving requests, and managing policy rules.">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27%3E%3Crect width=%2724%27 height=%2724%27 rx=%276%27 fill=%27%2318181b%27/%3E%3Cg transform=%27translate(3 3) scale(0.75)%27%3E%3Cpath d=%27M3.5 5.5A1.5 1.5 0 0 1 5 4h4.5v4.5L6 12l3.5 3.5V20H5a1.5 1.5 0 0 1-1.5-1.5v-13z%27 fill=%27%23fafafa%27/%3E%3Cpath d=%27M20.5 5.5A1.5 1.5 0 0 0 19 4h-4.5v4.5L18 12l-3.5 3.5V20H19a1.5 1.5 0 0 0 1.5-1.5v-13z%27 fill=%27%23fafafa%27/%3E%3Cpath d=%27M12 8.7 15.3 12 12 15.3 8.7 12Z%27 fill=%27%2322c55e%27/%3E%3C/g%3E%3C/svg%3E">
<style>
  /* Hallmark · checked: 2026-12-28 · genre: modern-minimal · shape: app screen
   * floor: 0 FAIL · fixed: 23 (10a, 20, 34, 39a, 40, 48, 56, 63, 64, 67) · built: the project · redesign: polish · v2.0.0 */
  /* ---- Precision Monochrome tokens: dark default, light via prefers-color-scheme or data-theme ---- */
  :root {
    color-scheme: dark;
    --bg-rail: #0b0b0c;
    --bg-0: #0f0f11;
    --bg-1: #151518;
    --bg-2: #1c1c20;
    --bg-3: #232328;
    --border: #242428;
    --border-strong: #34343b;
    --text: #f4f4f5;
    --text-2: #a1a1aa;
    --text-3: #8a8a94;
    --accent: #fafafa;
    --on-accent: #09090b;
    --accent-subtle: rgba(250,250,250,.08);
    --ok: #34d399;
    --ok-solid: #22c55e;
    --on-ok: #052e16;
    --ok-subtle: rgba(34,197,94,.11);
    --ok-border: rgba(34,197,94,.28);
    --warn: #fbbf24;
    --warn-solid: #f59e0b;
    --warn-subtle: rgba(245,158,11,.11);
    --warn-border: rgba(245,158,11,.30);
    --bad: #f87171;
    --bad-solid: #ef4444;
    --bad-subtle: rgba(239,68,68,.11);
    --bad-border: rgba(239,68,68,.30);
    --code-bg: #0c0c0e;
    --backdrop: rgba(0,0,0,.55);
    --shadow-seg: 0 1px 2px rgba(0,0,0,.18), inset 0 0 0 1px var(--border);
    --shadow-float: 0 12px 36px rgba(0,0,0,.48), 0 0 0 1px var(--border);
    --shadow-pop: 0 8px 24px rgba(0,0,0,.42), 0 0 0 1px var(--border-strong);
    --r-1: 5px;
    --r-2: 8px;
    --r-3: 10px;
    --rail-w: 224px;
    --mono: ui-monospace, "SF Mono", "Cascadia Code", "JetBrains Mono", Menlo, Consolas, monospace;
    --sans: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif;
    --ease: 140ms cubic-bezier(.2,.6,.2,1);
  }
  @media (prefers-color-scheme: light) {
    :root:not([data-theme="dark"]) {
      color-scheme: light;
      --bg-rail: #f6f6f7;
      --bg-0: #fbfbfc;
      --bg-1: #ffffff;
      --bg-2: #f1f1f3;
      --bg-3: #e9e9ed;
      --border: #e4e4e7;
      --border-strong: #cfcfd5;
      --text: #111113;
      --text-2: #52525b;
      --text-3: #66666f;
      --accent: #18181b;
      --on-accent: #fafafa;
      --accent-subtle: rgba(24,24,27,.06);
      --ok: #15803d;
      --ok-solid: #16a34a;
      --ok-subtle: rgba(22,163,74,.08);
      --ok-border: rgba(22,163,74,.26);
      --warn: #b45309;
      --warn-solid: #d97706;
      --warn-subtle: rgba(217,119,6,.09);
      --warn-border: rgba(217,119,6,.28);
      --bad: #b91c1c;
      --bad-solid: #dc2626;
      --bad-subtle: rgba(220,38,38,.08);
      --bad-border: rgba(220,38,38,.26);
      --code-bg: #f6f6f7;
      --backdrop: rgba(17,17,19,.24);
      --shadow-seg: 0 1px 2px rgba(0,0,0,.08), inset 0 0 0 1px var(--border);
    --shadow-float: 0 12px 32px rgba(0,0,0,.12), 0 0 0 1px var(--border);
      --shadow-pop: 0 8px 24px rgba(0,0,0,.10), 0 0 0 1px var(--border-strong);
    }
  }
  :root[data-theme="light"] {
    color-scheme: light;
    --bg-rail: #f6f6f7;
    --bg-0: #fbfbfc;
    --bg-1: #ffffff;
    --bg-2: #f1f1f3;
    --bg-3: #e9e9ed;
    --border: #e4e4e7;
    --border-strong: #cfcfd5;
    --text: #111113;
    --text-2: #52525b;
    --text-3: #66666f;
    --accent: #18181b;
    --on-accent: #fafafa;
    --accent-subtle: rgba(24,24,27,.06);
    --ok: #15803d;
    --ok-solid: #15803d;
    --on-ok: #ffffff;
    --ok-subtle: rgba(22,163,74,.08);
    --ok-border: rgba(22,163,74,.26);
    --warn: #b45309;
    --warn-solid: #d97706;
    --warn-subtle: rgba(217,119,6,.09);
    --warn-border: rgba(217,119,6,.28);
    --bad: #b91c1c;
    --bad-solid: #dc2626;
    --bad-subtle: rgba(220,38,38,.08);
    --bad-border: rgba(220,38,38,.26);
    --code-bg: #f6f6f7;
    --backdrop: rgba(17,17,19,.24);
    --shadow-seg: 0 1px 2px rgba(0,0,0,.08), inset 0 0 0 1px var(--border);
    --shadow-float: 0 12px 32px rgba(0,0,0,.12), 0 0 0 1px var(--border);
    --shadow-pop: 0 8px 24px rgba(0,0,0,.10), 0 0 0 1px var(--border-strong);
  }

  *, *::before, *::after { box-sizing: border-box; }
  html, body { height: 100%; overflow-x: clip; }
  body {
    margin: 0;
    background: var(--bg-0);
    color: var(--text);
    font: 13px/1.5 var(--sans);
    -webkit-font-smoothing: antialiased;
    overflow-y: hidden;
  }
  button, input, select, textarea { font: inherit; color: inherit; }
  button { cursor: pointer; }
  button:disabled { cursor: not-allowed; opacity: .4; }
  :focus-visible { outline: 1.5px solid var(--text); outline-offset: 2px; }
  .mono { font-family: var(--mono); }
  .num { font-variant-numeric: tabular-nums; }
  .muted { color: var(--text-3); }
  [hidden] { display: none !important; }
  .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  svg.i { width: 15px; height: 15px; flex: none; stroke: currentColor; fill: none; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }

  /* ---- app shell: left rail + main canvas ---- */
  .shell {
    display: grid;
    grid-template-columns: var(--rail-w) minmax(0, 1fr);
    height: 100vh;
    width: 100%;
  }

  .rail {
    display: flex;
    flex-direction: column;
    background: var(--bg-rail);
    border-right: 1px solid var(--border);
    padding: 14px 10px 12px;
    min-height: 0;
    user-select: none;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 4px 8px 16px;
    font-size: 14px;
    font-weight: 600;
    letter-spacing: -.02em;
    color: var(--text);
  }
  .brand-mark {
    width: 24px;
    height: 24px;
    display: grid;
    place-items: center;
    border-radius: 6px;
    background: var(--accent);
    color: var(--on-accent);
    flex: none;
  }
  .brand-mark svg { width: 16px; height: 16px; fill: currentColor; stroke: none; }
  .brand-tag {
    margin-left: auto;
    font-size: 11px;
    font-family: var(--sans);
    color: var(--text-3);
    border: 1px solid var(--border);
    border-radius: 4px;
    padding: 0 4px;
    line-height: 16px;
  }

  .nav-group {
    font-size: 11.5px;
    font-weight: 500;
    color: var(--text-3);
    padding: 0 8px 4px;
  }
  .nav {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .nav-btn {
    position: relative;
    display: flex;
    align-items: center;
    gap: 9px;
    width: 100%;
    height: 32px;
    padding: 0 8px;
    border: 0;
    border-radius: var(--r-1);
    background: transparent;
    color: var(--text-2);
    font-size: 13px;
    font-weight: 500;
    text-align: left;
    transition: background var(--ease), color var(--ease);
  }
  .nav-btn:hover { background: var(--bg-2); color: var(--text); }
  .nav-btn[aria-selected="true"] {
    background: var(--bg-2);
    color: var(--text);
    box-shadow: inset 0 0 0 1px var(--border);
  }
  .nav-btn[aria-selected="true"]::before {
    content: "";
    position: absolute;
    left: -10px;
    top: 7px;
    bottom: 7px;
    width: 2px;
    border-radius: 2px;
    background: var(--accent);
  }
  .nav-btn .label { flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .nav-btn .kbd-hint {
    font-family: var(--mono);
    font-size: 10px;
    color: var(--text-3);
    opacity: .7;
  }
  .badge-count {
    min-width: 18px;
    height: 18px;
    padding: 0 5px;
    border-radius: 4px;
    font-size: 11px;
    line-height: 18px;
    text-align: center;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    background: var(--warn-subtle);
    color: var(--warn);
    box-shadow: inset 0 0 0 1px var(--warn-border);
  }
  .badge-alert {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--bad-solid);
    flex: none;
  }

  .rail-foot {
    margin-top: auto;
    padding-top: 12px;
    border-top: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .conn {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 30px;
    padding: 0 8px;
    font-size: 12px;
    color: var(--text-3);
  }
  .conn .dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--text-3);
    flex: none;
  }
  .conn.on { color: var(--text-2); }
  .conn.on .dot { background: var(--ok-solid); box-shadow: 0 0 0 3px var(--ok-subtle); }
  .rail-meta {
    display: flex;
    align-items: center;
    gap: 4px;
    padding-top: 4px;
  }
  .rail-action {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 30px;
    padding: 0 8px;
    border: 0;
    border-radius: var(--r-1);
    background: transparent;
    color: var(--text-2);
    font-size: 12px;
    transition: background var(--ease), color var(--ease);
  }
  .rail-action:hover { background: var(--bg-2); color: var(--text); }
  .rail-action.grow { flex: 1; justify-content: flex-start; }

  /* ---- workspace pane ---- */
  .workspace {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    height: 100vh;
    position: relative;
  }
  .mobile-bar {
    display: none;
    align-items: center;
    gap: 8px;
    height: 48px;
    padding: 0 12px;
    border-bottom: 1px solid var(--border);
    background: var(--bg-rail);
    flex: none;
  }
  .topbar {
    display: flex;
    align-items: center;
    gap: 12px;
    height: 50px;
    padding: 0 24px;
    border-bottom: 1px solid var(--border);
    background: var(--bg-0);
    flex: none;
  }
  .topbar-title {
    font-size: 14px;
    font-weight: 600;
    letter-spacing: -.015em;
    margin: 0;
  }
  .topbar-sub {
    font-size: 12px;
    color: var(--text-3);
    font-variant-numeric: tabular-nums;
  }
  .topbar-right {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .sync-pill {
    font-size: 11px;
    color: var(--text-3);
    font-variant-numeric: tabular-nums;
  }

  /* ---- warning banner ---- */
  #banner {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 9px 24px;
    background: var(--warn-subtle);
    border-bottom: 1px solid var(--warn-border);
    color: var(--warn);
    font-size: 12.5px;
    flex: none;
  }
  #banner .msg { flex: 1; min-width: 0; word-break: break-word; }
  #banner-x {
    display: grid;
    place-items: center;
    width: 24px;
    height: 24px;
    border: 0;
    border-radius: var(--r-1);
    background: transparent;
    color: inherit;
    opacity: .8;
  }
  #banner-x:hover { opacity: 1; background: var(--warn-subtle); }

  /* ---- main scroll regions ---- */
  .view {
    flex: 1;
    overflow-y: auto;
    overflow-x: hidden;
    padding: 20px 24px 48px;
    min-height: 0;
  }
  .view-inner {
    max-width: 1180px;
    width: 100%;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 24px;
  }
  .view-wide {
    max-width: none;
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  /* ---- buttons & controls ---- */
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 30px;
    padding: 0 11px;
    border-radius: var(--r-1);
    border: 1px solid var(--border-strong);
    background: var(--bg-1);
    color: var(--text);
    font-size: 12.5px;
    font-weight: 500;
    white-space: nowrap;
    transition: background var(--ease), border-color var(--ease), color var(--ease), opacity var(--ease);
  }
  .btn:hover:not(:disabled) { background: var(--bg-2); border-color: var(--text-3); }
  .btn.sm { height: 26px; padding: 0 8px; font-size: 12px; }
  .btn.primary {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--on-accent);
  }
  .btn:disabled {
    background: var(--bg-2);
    border-color: var(--border);
    color: var(--text-3);
    cursor: not-allowed;
    opacity: .7;
  }
  .btn.primary:hover:not(:disabled) { filter: brightness(0.9); background: var(--accent); border-color: var(--accent); }
  .btn.success {
    background: var(--ok-solid);
    border-color: var(--ok-solid);
    color: var(--on-ok);
  }
  .btn.success:hover:not(:disabled) { filter: brightness(1.06); }
  .btn.danger-outline {
    background: transparent;
    border-color: var(--bad-border);
    color: var(--bad);
  }
  .btn.danger-outline:hover:not(:disabled) { background: var(--bad-subtle); border-color: var(--bad-solid); }
  .btn.ghost {
    border-color: transparent;
    background: transparent;
    color: var(--text-2);
  }
  .btn.ghost:hover:not(:disabled) { background: var(--bg-2); color: var(--text); border-color: transparent; }

  .icon-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border: 1px solid transparent;
    border-radius: var(--r-1);
    background: transparent;
    color: var(--text-2);
    transition: background var(--ease), color var(--ease), border-color var(--ease);
  }
  .icon-btn:hover:not(:disabled) { background: var(--bg-2); color: var(--text); border-color: var(--border); }
  .icon-btn.bordered { border-color: var(--border); background: var(--bg-1); }

  .kbd {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 18px;
    height: 17px;
    padding: 0 4px;
    font-family: var(--mono);
    font-size: 10px;
    line-height: 1;
    color: var(--text-3);
    background: var(--bg-2);
    border: 1px solid var(--border);
    border-radius: 4px;
  }

  .seg {
    display: inline-flex;
    align-items: center;
    gap: 1px;
    padding: 2px;
    background: var(--bg-2);
    border: 1px solid var(--border);
    border-radius: var(--r-1);
  }
  .seg button {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 24px;
    padding: 0 9px;
    border: 0;
    border-radius: 4px;
    background: transparent;
    color: var(--text-2);
    font-size: 12px;
    font-weight: 500;
    transition: background var(--ease), color var(--ease);
  }
  .seg button:hover { color: var(--text); }
  .seg button[aria-pressed="true"], .seg button[aria-selected="true"] {
    background: var(--bg-1);
    color: var(--text);
    box-shadow: var(--shadow-seg);
  }

  .field, .search {
    height: 30px;
    padding: 0 8px;
    border: 1px solid var(--border);
    border-radius: var(--r-1);
    background: var(--bg-1);
    color: var(--text);
    font-size: 12.5px;
    transition: border-color var(--ease), background var(--ease);
  }
  .field:hover, .search:hover { border-color: var(--border-strong); }
  .field:focus-visible, .search:focus-visible { outline: 1.5px solid var(--text); outline-offset: 0; }
  .field[aria-invalid="true"] { border-color: var(--bad-solid); }
  .search { width: 250px; padding-left: 29px; }
  .search-wrap { position: relative; display: inline-flex; align-items: center; }
  .search-wrap svg.i { position: absolute; left: 9px; color: var(--text-3); pointer-events: none; width: 13px; height: 13px; }
  .search-wrap .kbd { position: absolute; right: 6px; pointer-events: none; }

  /* ---- surfaces, pills, chips ---- */
  .card {
    background: var(--bg-1);
    border: 1px solid var(--border);
    border-radius: var(--r-2);
  }

  .pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 20px;
    padding: 0 7px;
    border-radius: 4px;
    font-size: 11px;
    font-weight: 500;
    letter-spacing: .01em;
    white-space: nowrap;
    border: 1px solid transparent;
    line-height: 1;
  }
  .pill::before {
    content: "";
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: currentColor;
    flex: none;
  }
  .pill.nodot::before { display: none; }
  .pill.ok { color: var(--ok); background: var(--ok-subtle); border-color: var(--ok-border); }
  .pill.bad { color: var(--bad); background: var(--bad-subtle); border-color: var(--bad-border); }
  .pill.warn { color: var(--warn); background: var(--warn-subtle); border-color: var(--warn-border); }
  .pill.info { color: var(--text-2); background: var(--bg-2); border-color: var(--border); }

  .chips { display: inline-flex; flex-wrap: wrap; gap: 4px; }
  .chip {
    display: inline-flex;
    align-items: center;
    height: 19px;
    padding: 0 6px;
    border-radius: 4px;
    font-family: var(--sans);
    font-size: 11px;
    font-weight: 500;
    color: var(--text-2);
    background: var(--bg-2);
    border: 1px solid var(--border);
    white-space: nowrap;
  }
  .chip.bad { color: var(--bad); background: var(--bad-subtle); border-color: var(--bad-border); }
  .chip.warn { color: var(--warn); background: var(--warn-subtle); border-color: var(--warn-border); }

  .code {
    margin: 0;
    padding: 10px 12px;
    border-radius: var(--r-1);
    background: var(--code-bg);
    border: 1px solid var(--border);
    font-family: var(--mono);
    font-size: 11.5px;
    line-height: 1.55;
    color: var(--text);
    white-space: pre-wrap;
    word-break: break-word;
    max-height: 240px;
    overflow: auto;
  }
  .code-wrap { position: relative; }
  .copy-btn {
    position: absolute;
    top: 6px;
    right: 6px;
    height: 22px;
    padding: 0 7px;
    font-size: 11px;
    border-radius: 4px;
    border: 1px solid var(--border);
    background: var(--bg-1);
    color: var(--text-2);
    opacity: .85;
    transition: opacity var(--ease), color var(--ease), border-color var(--ease);
  }
  .copy-btn:hover { opacity: 1; color: var(--text); border-color: var(--border-strong); }

  /* ---- telemetry strip (Home view) ---- */
  .telemetry {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, .85fr)) minmax(280px, 1.85fr);
    background: var(--bg-1);
    border: 1px solid var(--border);
    border-radius: var(--r-2);
    overflow: hidden;
  }
  .metric {
    padding: 14px 16px;
    border-right: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    gap: 5px;
    min-width: 0;
  }
  .metric:last-child { border-right: 0; }
  button.metric {
    background: transparent;
    border-top: 0;
    border-bottom: 0;
    border-left: 0;
    text-align: left;
    transition: background var(--ease);
  }
  button.metric:hover { background: var(--bg-2); }
  .metric-k {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    font-weight: 500;
    color: var(--text-3);
  }
  .metric-k .dot { width: 6px; height: 6px; border-radius: 50%; flex: none; }
  .metric-k .dot.ok { background: var(--ok-solid); }
  .metric-k .dot.bad { background: var(--bad-solid); }
  .metric-k .dot.warn { background: var(--warn-solid); }
  .metric-k .dot.info { background: var(--text-3); }
  .metric-v {
    font-size: 24px;
    font-weight: 600;
    letter-spacing: -.03em;
    line-height: 1.1;
    font-variant-numeric: tabular-nums;
  }
  .metric-s {
    font-size: 11.5px;
    color: var(--text-3);
    font-variant-numeric: tabular-nums;
  }
  .ratio-bar {
    display: flex;
    width: 100%;
    height: 5px;
    border-radius: 99px;
    overflow: hidden;
    background: var(--bg-2);
    gap: 1px;
    margin-top: 4px;
  }
  .ratio-bar .seg-ok { background: var(--ok-solid); }
  .ratio-bar .seg-bad { background: var(--bad-solid); }
  .ratio-bar .seg-warn { background: var(--warn-solid); }
  .ratio-bar .seg-info { background: var(--text-3); opacity: .45; }

  .spark-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .spark-legend {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 11px;
    color: var(--text-3);
  }
  .spark-legend span { display: inline-flex; align-items: center; gap: 4px; }
  .spark-legend i { width: 6px; height: 6px; border-radius: 2px; display: inline-block; }
  .spark-legend i.ok { background: var(--ok-solid); }
  .spark-legend i.bad { background: var(--bad-solid); }
  .spark-legend i.warn { background: var(--warn-solid); }
  .spark-svg { width: 100%; height: 48px; display: block; margin-top: 2px; }
  .spark-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 11px;
    color: var(--text-3);
    font-variant-numeric: tabular-nums;
  }
  .queue-more {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 14px;
    border-radius: var(--r-2);
    background: var(--bg-1);
    border: 1px dashed var(--border-strong);
    font-size: 12.5px;
    color: var(--text-2);
  }

  /* ---- sections ---- */
  .section { display: flex; flex-direction: column; gap: 10px; }
  .section-head {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }
  .section-title {
    margin: 0;
    font-size: 13px;
    font-weight: 600;
    color: var(--text);
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }
  .count {
    font-family: var(--mono);
    font-size: 11px;
    font-weight: 500;
    color: var(--text-3);
  }
  .section-help { margin: -4px 0 0; font-size: 12px; color: var(--text-3); }
  .section-tools { margin-left: auto; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }

  /* ---- cards: pending approvals, tool alerts, suggestions ---- */
  .stack { display: flex; flex-direction: column; gap: 8px; }
  .pcard {
    padding: 14px 16px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    transition: border-color var(--ease), background var(--ease);
  }
  .pcard.alert-card { border-left: 2px solid var(--bad-solid); }
  .pcard.pending-card { border-left: 2px solid var(--warn-solid); position: relative; overflow: hidden; padding-top: 15px; }
  .pcard.pending-card.is-selected {
    border-color: var(--border-strong);
    border-left-color: var(--warn-solid);
    background: var(--bg-2);
    box-shadow: 0 0 0 1px var(--border-strong);
  }
  .pcard.suggest-card { border-left: 2px solid var(--text-3); }
  .pcard-head {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .pcard-title {
    font-family: var(--mono);
    font-size: 13px;
    font-weight: 600;
    color: var(--text);
  }
  .pcard-title .slash { color: var(--text-3); font-weight: 400; margin: 0 2px; }
  .wait {
    margin-left: auto;
    font-family: var(--mono);
    font-size: 11.5px;
    color: var(--warn);
    font-variant-numeric: tabular-nums;
  }
  .wait-track {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 2px;
    background: var(--bg-2);
    overflow: hidden;
  }
  .wait-fill { height: 100%; width: 100%; background: var(--warn-solid); transform-origin: left; transition: transform 900ms linear; }
  .pcard-why { font-size: 12.5px; color: var(--text-2); margin: 0; }
  .actions {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
    padding-top: 2px;
  }
  .actions .grow { flex: 1; }
  .actions .sep-v { width: 1px; height: 18px; background: var(--border); margin: 0 4px; }
  .help-inline { font-size: 12px; color: var(--text-3); }

  /* ---- empty state ---- */
  .empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    gap: 6px;
    padding: 34px 20px;
    color: var(--text-3);
  }
  .empty.compact { padding: 24px 16px; }
  .empty svg.i { width: 18px; height: 18px; color: var(--text-3); opacity: .75; margin-bottom: 2px; }
  .empty strong { color: var(--text-2); font-size: 13px; font-weight: 500; }
  .empty span { font-size: 12px; color: var(--text-3); max-width: 340px; }

  /* ---- audit table ---- */
  .table-wrap { overflow-x: auto; }
  table.audit-tbl {
    width: 100%;
    border-collapse: collapse;
    font-size: 12.5px;
  }
  table.audit-tbl thead th {
    text-align: left;
    font-size: 11.5px;
    font-weight: 500;
    color: var(--text-3);
    padding: 8px 12px;
    border-bottom: 1px solid var(--border);
    background: var(--bg-1);
    white-space: nowrap;
  }
  table.audit-tbl thead th.dur { text-align: right; }
  table.audit-tbl tbody tr.row {
    cursor: pointer;
    border-bottom: 1px solid var(--border);
    transition: background var(--ease);
  }
  table.audit-tbl tbody tr.row:last-child { border-bottom: 0; }
  table.audit-tbl tbody tr.row:hover { background: var(--bg-2); }
  table.audit-tbl tbody tr.row.is-active { background: var(--accent-subtle); box-shadow: inset 2px 0 0 var(--accent); }
  table.audit-tbl tbody td {
    padding: 9px 12px;
    vertical-align: middle;
  }
  td.t {
    color: var(--text-3);
    font-family: var(--mono);
    font-size: 11.5px;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
    width: 82px;
  }
  td.target {
    font-family: var(--mono);
    font-size: 12px;
    white-space: nowrap;
  }
  td.target .srv { color: var(--text-3); }
  td.target .sep { color: var(--text-3); margin: 0 3px; opacity: .55; }
  td.target .tl { color: var(--text); font-weight: 500; }
  td.why { color: var(--text-2); max-width: 440px; }
  td.dur {
    text-align: right;
    color: var(--text-3);
    font-family: var(--mono);
    font-size: 11.5px;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
    width: 76px;
  }

  /* ---- slide-over inspector drawer ---- */
  .drawer-backdrop {
    position: fixed;
    inset: 0;
    background: var(--backdrop);
    z-index: 40;
    opacity: 0;
    pointer-events: none;
    transition: opacity 180ms ease;
  }
  .drawer-backdrop.open { opacity: 1; pointer-events: auto; }
  .drawer {
    position: fixed;
    top: 0;
    right: 0;
    bottom: 0;
    width: min(460px, 100%);
    background: var(--bg-1);
    box-shadow: var(--shadow-float);
    z-index: 45;
    display: flex;
    flex-direction: column;
    transform: translateX(100%);
    visibility: hidden; /* closed: no shadow at the page edge, and Tab skips its buttons */
    transition: transform 200ms cubic-bezier(.2,.7,.2,1), visibility 0s 200ms;
  }
  .drawer.open {
    transform: translateX(0);
    visibility: visible;
    transition: transform 200ms cubic-bezier(.2,.7,.2,1);
  }
  .drawer-head {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 16px 18px 14px;
    border-bottom: 1px solid var(--border);
    flex: none;
  }
  .drawer-title {
    font-family: var(--mono);
    font-size: 13.5px;
    font-weight: 600;
    word-break: break-word;
    margin: 0 0 6px;
  }
  .drawer-sub {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    font-size: 11.5px;
    color: var(--text-3);
    font-variant-numeric: tabular-nums;
  }
  .drawer-body {
    flex: 1;
    overflow-y: auto;
    padding: 16px 18px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .drawer-sec-k {
    font-size: 11.5px;
    font-weight: 600;
    color: var(--text-3);
    margin: 0 0 8px;
  }
  .pipeline-strip {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 12px;
    border-radius: var(--r-1);
    background: var(--bg-2);
    border: 1px solid var(--border);
    flex-wrap: wrap;
  }
  .pipeline-step { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--text-2); }
  .meta-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1px;
    background: var(--border);
    border: 1px solid var(--border);
    border-radius: var(--r-1);
    overflow: hidden;
  }
  .meta-cell {
    background: var(--bg-1);
    padding: 9px 11px;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .meta-cell .k { font-size: 11px; color: var(--text-3); }
  .meta-cell .v { font-size: 12px; color: var(--text); font-family: var(--mono); word-break: break-word; }
  .drawer-foot {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 18px;
    border-top: 1px solid var(--border);
    background: var(--bg-rail);
    flex: none;
  }

  /* ---- policy view: rules in order + sticky sim rail ---- */
  .policy-intro {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
  }
  .policy-intro p { margin: 0; font-size: 12.5px; color: var(--text-2); }
  .steps {
    list-style: none;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin: 0;
    padding: 0;
  }
  .steps li {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: var(--text-3);
    font-weight: 500;
  }
  .steps li .n {
    width: 19px;
    height: 19px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    font-size: 10.5px;
    font-family: var(--mono);
    border: 1px solid var(--border-strong);
    background: var(--bg-1);
    color: var(--text-3);
  }
  .steps li.current { color: var(--text); }
  .steps li.current .n { background: var(--accent); border-color: var(--accent); color: var(--on-accent); }
  .steps li.done { color: var(--ok); }
  .steps li.done .n { background: var(--ok-subtle); border-color: var(--ok-border); color: var(--ok); }
  .steps li + li::before {
    content: "";
    width: 16px;
    height: 1px;
    background: var(--border-strong);
    margin-right: 2px;
  }

  .policy-grid {
    display: grid;
    grid-template-columns: minmax(0, 1.35fr) minmax(300px, .85fr);
    gap: 16px;
    align-items: start;
  }
  .editor-card { display: flex; flex-direction: column; overflow: hidden; }
  .editor-bar {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 14px;
    border-bottom: 1px solid var(--border);
    background: var(--bg-rail);
  }
  .editor-file { font-family: var(--mono); font-size: 12px; color: var(--text-2); }
  .unsaved {
    margin-left: auto;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 11.5px;
    color: var(--warn);
    font-weight: 500;
  }
  .unsaved::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: var(--warn-solid); }

  #simple {
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 20px;
  }
  #yaml {
    width: 100%;
    min-height: 490px;
    resize: vertical;
    border: 0;
    outline: none;
    padding: 14px 16px;
    background: var(--code-bg);
    color: var(--text);
    font-family: var(--mono);
    font-size: 12.5px;
    line-height: 1.6;
    tab-size: 2;
  }
  .editor-foot {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 14px;
    border-top: 1px solid var(--border);
    background: var(--bg-rail);
    flex-wrap: wrap;
  }
  .editor-foot .hint { margin-left: auto; font-size: 11.5px; color: var(--text-3); }

  /* simple editor groups */
  .sgroup { display: flex; flex-direction: column; gap: 8px; }
  .sgroup-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
  .sgroup h3 { margin: 0; font-size: 13px; font-weight: 600; color: var(--text); }
  .sgroup .help { margin: 0; font-size: 12px; color: var(--text-3); }
  .toolbar { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }

  /* rules in order */
  .ladder {
    display: flex;
    flex-direction: column;
    position: relative;
  }
  .ladder-item {
    position: relative;
    padding-left: 34px;
    padding-bottom: 8px;
  }
  .ladder-item:last-child { padding-bottom: 0; }
  .ladder-item::before {
    content: "";
    position: absolute;
    left: 11px;
    top: 22px;
    bottom: 0;
    width: 1px;
    background: var(--border-strong);
  }
  .ladder-item:last-child::before { display: none; }
  .ladder-num {
    position: absolute;
    left: 0;
    top: 9px;
    width: 23px;
    height: 23px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    font-family: var(--mono);
    font-size: 11px;
    font-weight: 600;
    color: var(--text-2);
    background: var(--bg-2);
    border: 1px solid var(--border-strong);
    z-index: 1;
  }
  .rule-box {
    background: var(--bg-0);
    border: 1px solid var(--border);
    border-radius: var(--r-2);
    transition: border-color var(--ease), box-shadow var(--ease);
  }
  .rule-box:hover { border-color: var(--border-strong); }
  .rule-box.is-open { background: var(--bg-1); border-color: var(--border-strong); }
  .rule-box.dragging { opacity: .45; }
  .rule-box.drag-over { box-shadow: 0 -2px 0 0 var(--accent); }
  .rule-row {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 10px;
    cursor: pointer;
    min-height: 40px;
  }
  .drag-handle {
    color: var(--text-3);
    cursor: grab;
    display: inline-flex;
    align-items: center;
    padding: 2px;
    border-radius: 3px;
  }
  .drag-handle:hover { color: var(--text); background: var(--bg-2); }
  .drag-handle:active { cursor: grabbing; }
  .rule-sum {
    flex: 1;
    min-width: 0;
    font-size: 12.5px;
    color: var(--text);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .rule-flags { display: inline-flex; gap: 4px; flex: none; }
  .rule-tools { display: inline-flex; align-items: center; gap: 1px; flex: none; }
  select.pillsel {
    appearance: none;
    height: 22px;
    padding: 0 8px;
    border-radius: 4px;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
    border: 1px solid transparent;
    outline: none;
    flex: none;
  }
  select.pillsel.ok { color: var(--ok); background: var(--ok-subtle); border-color: var(--ok-border); }
  select.pillsel.warn { color: var(--warn); background: var(--warn-subtle); border-color: var(--warn-border); }
  select.pillsel.bad { color: var(--bad); background: var(--bad-subtle); border-color: var(--bad-border); }

  .rule-editor {
    padding: 12px 12px 12px;
    border-top: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .fld { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
  .fld label { font-size: 11px; color: var(--text-3); font-weight: 500; }
  .conds { display: flex; flex-direction: column; gap: 6px; }
  .chk { display: inline-flex; align-items: flex-start; gap: 8px; font-size: 12.5px; color: var(--text-2); cursor: pointer; }
  .chk input { margin-top: 3px; accent-color: var(--accent); }
  details.more summary {
    cursor: pointer;
    font-size: 12px;
    color: var(--text-2);
    font-weight: 500;
    padding: 2px 0;
  }
  details.more[open] summary { margin-bottom: 8px; }
  .argrow { display: grid; grid-template-columns: 1fr auto 1fr auto; gap: 6px; align-items: center; margin-bottom: 6px; }
  .argrow.ro { grid-template-columns: auto auto 1fr auto auto; }
  .argrow code { font-family: var(--mono); font-size: 12px; padding: 2px 6px; background: var(--bg-2); border-radius: 4px; }
  .hintline { font-size: 11.5px; color: var(--text-3); margin: 2px 0 8px; }

  /* template popover */
  details.menu { position: relative; }
  details.menu summary { list-style: none; }
  details.menu summary::-webkit-details-marker { display: none; }
  .menu-list {
    position: absolute;
    top: calc(100% + 5px);
    left: 0;
    min-width: 210px;
    background: var(--bg-1);
    border-radius: var(--r-2);
    box-shadow: var(--shadow-pop);
    padding: 4px;
    z-index: 15;
    display: flex;
    flex-direction: column;
    gap: 1px;
  }
  .menu-list .btn { justify-content: flex-start; width: 100%; height: 28px; }

  /* roots & limits */
  .roots { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; }
  .roots li {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 3px 2px 8px;
    border: 1px solid var(--border);
    border-radius: var(--r-1);
    background: var(--bg-0);
  }
  .roots code { font-family: var(--mono); font-size: 12px; }
  .addrow { display: flex; gap: 6px; }
  .addrow .field { flex: 1; }
  .limit-card {
    padding: 10px 12px;
    background: var(--bg-0);
    border: 1px solid var(--border);
    border-radius: var(--r-2);
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .limit-line { display: flex; align-items: center; gap: 8px; font-size: 12.5px; color: var(--text-2); }
  .limit-line .field { width: 92px; font-family: var(--mono); }

  /* simulation rail */
  .sim-panel {
    position: sticky;
    top: 16px;
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .sim-panel h3 { margin: 0; font-size: 13px; font-weight: 600; color: var(--text); }
  .sim-panel .help { margin: -8px 0 0; font-size: 12px; color: var(--text-3); }
  .sim-stats {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 1px;
    background: var(--border);
    border: 1px solid var(--border);
    border-radius: var(--r-1);
    overflow: hidden;
  }
  .sim-tile { background: var(--bg-0); padding: 10px 12px; display: flex; flex-direction: column; gap: 2px; }
  .sim-tile .k { font-size: 11px; color: var(--text-3); }
  .sim-tile .v { font-size: 20px; font-weight: 600; font-variant-numeric: tabular-nums; letter-spacing: -.02em; }
  .sim-tile.ok .v { color: var(--ok); }
  .sim-tile.bad .v { color: var(--bad); }
  .sim-tile.warn .v { color: var(--warn); }
  .sim-notes { font-size: 11.5px; color: var(--text-3); display: flex; flex-direction: column; gap: 3px; }
  .changes { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; max-height: 360px; overflow-y: auto; }
  .changes li {
    padding: 9px 10px;
    border: 1px solid var(--border);
    border-radius: var(--r-1);
    background: var(--bg-0);
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .changes .line { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 12px; }
  .changes .arrow { color: var(--text-3); font-size: 11px; }
  .changes .rule { margin-left: auto; font-family: var(--mono); font-size: 11px; color: var(--text-3); }
  .changes .why { font-size: 11.5px; color: var(--text-2); }

  /* callout */
  .callout {
    display: flex;
    align-items: flex-start;
    gap: 9px;
    padding: 10px 12px;
    border-radius: var(--r-1);
    border: 1px solid var(--border);
    font-size: 12.5px;
  }
  .callout.ok { background: var(--ok-subtle); border-color: var(--ok-border); color: var(--ok); }
  .callout.err { background: var(--bad-subtle); border-color: var(--bad-border); color: var(--bad); }
  .callout pre { margin: 0; font-family: var(--mono); font-size: 12px; white-space: pre-wrap; word-break: break-word; }

  /* ---- servers grid ---- */
  .servers-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
    gap: 12px;
  }
  .srv-card {
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .srv-head { display: flex; align-items: center; gap: 8px; }
  .srv-name { font-family: var(--mono); font-size: 14px; font-weight: 600; color: var(--text); flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .srv-meta { font-size: 12px; color: var(--text-3); font-variant-numeric: tabular-nums; display: flex; gap: 10px; flex-wrap: wrap; }
  .srv-tools { display: flex; flex-wrap: wrap; gap: 4px; max-height: 110px; overflow-y: auto; }
  .srv-foot { display: flex; gap: 6px; padding-top: 4px; border-top: 1px solid var(--border); margin-top: auto; }

  /* ---- shortcuts modal ---- */
  .modal-backdrop {
    position: fixed;
    inset: 0;
    background: var(--backdrop);
    z-index: 60;
    display: grid;
    place-items: center;
    padding: 20px;
  }
  .modal {
    width: min(440px, 100%);
    background: var(--bg-1);
    border-radius: var(--r-3);
    box-shadow: var(--shadow-float);
    overflow: hidden;
  }
  .modal-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 13px 16px;
    border-bottom: 1px solid var(--border);
  }
  .modal-head h3 { margin: 0; font-size: 13.5px; font-weight: 600; }
  .klist { padding: 10px 16px 14px; display: flex; flex-direction: column; gap: 7px; }
  .krow { display: flex; align-items: center; justify-content: space-between; gap: 12px; font-size: 12.5px; color: var(--text-2); }
  .krow .keys { display: inline-flex; gap: 4px; }

  /* ---- toasts ---- */
  #toasts {
    position: fixed;
    bottom: 18px;
    right: 18px;
    z-index: 70;
    display: flex;
    flex-direction: column;
    gap: 6px;
    pointer-events: none;
  }
  .toast {
    padding: 9px 13px;
    border-radius: var(--r-2);
    background: var(--bg-1);
    color: var(--text);
    font-size: 12.5px;
    box-shadow: var(--shadow-pop);
    animation: toastIn 160ms ease;
  }
  @keyframes toastIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }

  /* ---- responsive ---- */
  @media (max-width: 1060px) {
    .telemetry { grid-template-columns: repeat(2, 1fr); }
    .metric { border-bottom: 1px solid var(--border); }
    .metric:nth-child(2n) { border-right: 0; }
    .metric:last-child { grid-column: 1 / -1; border-bottom: 0; border-right: 0; }
    .policy-grid { grid-template-columns: 1fr; }
    .sim-panel { position: static; }
  }
  @media (max-width: 820px) {
    body { overflow: auto; }
    .shell { grid-template-columns: 1fr; height: auto; min-height: 100vh; width: 100%; }
    .rail { display: none; }
    .workspace { height: auto; min-height: 100vh; }
    .mobile-bar { display: flex; position: sticky; top: 0; z-index: 25; }
    table.audit-tbl thead th { position: static; }
    .topbar { padding: 0 14px; height: 46px; }
    .topbar-sub, .sync-pill, #pending-hints, #approvals-hints { display: none; }
    .view { padding: 14px 14px 48px; overflow: visible; }
    .search { width: 100%; }
    .search-wrap { flex: 1; min-width: 160px; }
    .search-wrap .kbd { display: none; }
    th.c-flags, td.c-flags, th.dur, td.dur { display: none; }
    .pair { grid-template-columns: 1fr; }
    .argrow { grid-template-columns: 1fr; }
    .steps li span.lbl { display: none; }
    .steps li.current span.lbl { display: inline; }
    .editor-foot .hint { display: none; }
    .rule-sum { white-space: normal; }
  }
  @media (max-width: 600px) {
    .rule-row { flex-wrap: wrap; }
    .rule-tools { margin-left: auto; }
    .rule-sum { order: 1; flex: 1 0 100%; overflow-wrap: anywhere; }
    .rule-flags { order: 2; }
    .rule-flags:empty { display: none; }
  }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { transition-duration: 0ms !important; animation-duration: 0ms !important; }
  }
</style>
</head>
<body>
<div class="shell">
  <!-- left navigation rail -->
  <aside class="rail" aria-label="Navigation">
    <div class="brand">
      <span class="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 24 24"><path d="M3.5 5.5A1.5 1.5 0 0 1 5 4h4.5v4.5L6 12l3.5 3.5V20H5a1.5 1.5 0 0 1-1.5-1.5v-13z"/><path d="M20.5 5.5A1.5 1.5 0 0 0 19 4h-4.5v4.5L18 12l-3.5 3.5V20H19a1.5 1.5 0 0 0 1.5-1.5v-13z"/><path d="M12 8.7 15.3 12 12 15.3 8.7 12Z"/></svg>
      </span>
      <span>nodgate</span>
      <span class="brand-tag">local</span>
    </div>

    <div class="nav-group">Workspace</div>
    <nav class="nav" role="tablist" aria-label="Sections">
      <button class="nav-btn" role="tab" id="tab-live" aria-selected="true" aria-controls="live">
        <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 12h-4l-3 7-6-14-3 7H2"/></svg>
        <span class="label">Home</span>
        <span class="kbd-hint">1</span>
      </button>
      <button class="nav-btn" role="tab" id="tab-approvals" aria-selected="false" aria-controls="approvals">
        <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
        <span class="label">Approvals</span>
        <span class="badge-count" id="live-badge" hidden>0</span>
        <span class="kbd-hint">2</span>
      </button>
      <button class="nav-btn" role="tab" id="tab-activity" aria-selected="false" aria-controls="activity">
        <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10"/></svg>
        <span class="label">Activity</span>
        <span class="kbd-hint">3</span>
      </button>
      <button class="nav-btn" role="tab" id="tab-policy" aria-selected="false" aria-controls="policy">
        <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 4 6v6c0 4.5 3.2 8 8 9 4.8-1 8-4.5 8-9V6l-8-3z"/></svg>
        <span class="label">Policy</span>
        <span class="kbd-hint">4</span>
      </button>
      <button class="nav-btn" role="tab" id="tab-servers" aria-selected="false" aria-controls="servers">
        <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="6" rx="1.5"/><rect x="3" y="14" width="18" height="6" rx="1.5"/><path d="M7 7h.01M7 17h.01"/></svg>
        <span class="label">Servers</span>
        <span class="badge-alert" id="servers-alert-dot" hidden title="Open tool alerts"></span>
        <span class="kbd-hint">5</span>
      </button>
    </nav>

    <div class="rail-foot">
      <div class="conn" id="conn" role="status">
        <span class="dot"></span>
        <span id="conn-txt">Connecting&hellip;</span>
      </div>
      <div class="rail-meta">
        <button type="button" class="rail-action grow" id="btn-shortcuts" aria-label="Keyboard shortcuts">
          <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8"/></svg>
          <span>Shortcuts</span>
          <span class="kbd" style="margin-left:auto">?</span>
        </button>
        <button type="button" class="rail-action" id="theme" title="Toggle theme" aria-label="Toggle theme"></button>
      </div>
    </div>
  </aside>

  <!-- main workspace -->
  <div class="workspace">
    <!-- compact top bar for narrow/mobile viewports -->
    <header class="mobile-bar">
      <span class="brand-mark" aria-hidden="true" style="width:22px;height:22px">
        <svg viewBox="0 0 24 24" style="width:15px;height:15px"><path d="M3.5 5.5A1.5 1.5 0 0 1 5 4h4.5v4.5L6 12l3.5 3.5V20H5a1.5 1.5 0 0 1-1.5-1.5v-13z"/><path d="M20.5 5.5A1.5 1.5 0 0 0 19 4h-4.5v4.5L18 12l-3.5 3.5V20H19a1.5 1.5 0 0 0 1.5-1.5v-13z"/><path d="M12 8.7 15.3 12 12 15.3 8.7 12Z"/></svg>
      </span>
      <div class="seg" id="mobile-nav" role="group" aria-label="Sections">
        <button type="button" data-tab="live" aria-pressed="true">Home</button>
        <button type="button" data-tab="approvals" aria-pressed="false">Queue</button>
        <button type="button" data-tab="activity" aria-pressed="false">Log</button>
        <button type="button" data-tab="policy" aria-pressed="false">Policy</button>
        <button type="button" data-tab="servers" aria-pressed="false">Servers</button>
      </div>
      <button type="button" class="icon-btn" id="theme-mobile" aria-label="Toggle theme" style="margin-left:auto"></button>
    </header>

    <div class="topbar">
      <h1 class="topbar-title" id="page-title">Home</h1>
      <span class="topbar-sub" id="page-sub"></span>
      <div class="topbar-right">
        <span class="sync-pill" id="last-sync"></span>
        <button type="button" class="btn sm ghost" id="btn-refresh" title="Refresh data">
          <svg class="i" viewBox="0 0 24 24" aria-hidden="true" style="width:13px;height:13px"><path d="M21 12a9 9 0 1 1-2.6-6.3L21 8"/><path d="M21 3v5h-5"/></svg>
          Refresh
        </button>
      </div>
    </div>

    <div id="banner" role="alert" hidden>
      <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/></svg>
      <span class="msg" id="banner-msg"></span>
      <button type="button" id="banner-x" title="Dismiss" aria-label="Dismiss warning"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
    </div>

    <!-- VIEW 1: LIVE (Telemetry + Alerts + Approvals + Suggestions + Recent Activity) -->
    <main class="view" id="live" role="tabpanel" aria-labelledby="tab-live">
      <div class="view-inner">
        <div class="telemetry" id="telemetry"></div>

        <section class="section" id="tool-alerts-section" hidden>
          <div class="section-head">
            <h2 class="section-title">Tool alerts <span class="count" id="tool-alerts-count"></span></h2>
            <div class="section-tools">
              <button type="button" class="btn sm ghost" id="toggle-blocked-alerts" hidden></button>
            </div>
          </div>
          <p class="section-help">A server is offering a tool whose description looks like hidden instructions, or changed since you pinned it.</p>
          <div id="tool-alerts" class="stack"></div>
        </section>

        <section class="section">
          <div class="section-head">
            <h2 class="section-title">Pending approvals <span class="count" id="pending-count"></span></h2>
            <div class="section-tools">
              <span class="help-inline" id="pending-hints" hidden><span class="kbd">j</span> <span class="kbd">k</span> select &nbsp; <span class="kbd">a</span> approve &nbsp; <span class="kbd">d</span> deny</span>
              <button type="button" class="btn sm ghost" id="btn-open-queue" hidden>Open queue</button>
            </div>
          </div>
          <div id="pending" class="stack"></div>
          <div class="queue-more" id="pending-more" hidden>
            <span id="pending-more-txt"></span>
            <button type="button" class="btn sm" id="btn-more-queue">Open full queue</button>
          </div>
        </section>

        <section class="section" id="suggest-section" hidden>
          <div class="section-head">
            <h2 class="section-title">Suggested rules <span class="count" id="suggest-count"></span></h2>
          </div>
          <p class="section-help">Derived from repeated decisions and replayed against your history. None reverse a past answer.</p>
          <div id="suggest" class="stack"></div>
        </section>

        <section class="section">
          <div class="section-head">
            <h2 class="section-title">Recent activity</h2>
            <div class="section-tools">
              <button type="button" class="btn sm ghost" id="btn-view-all">Full log</button>
            </div>
          </div>
          <div class="card table-wrap">
            <table class="audit-tbl">
              <thead><tr>
                <th>Time</th><th>Server / Tool</th><th>Decision</th><th>Why</th><th class="c-flags">Flags</th><th class="dur">Duration</th>
              </tr></thead>
              <tbody id="audit-recent"></tbody>
            </table>
            <div id="audit-recent-empty"></div>
          </div>
        </section>
      </div>
    </main>

    <!-- VIEW 2: APPROVALS (Full pending triage queue) -->
    <main class="view" id="approvals" role="tabpanel" aria-labelledby="tab-approvals" hidden>
      <div class="view-inner">
        <div class="section-head">
          <div class="seg" id="approval-phase" role="group" aria-label="Filter by request phase">
            <button type="button" data-phase="" aria-pressed="true">All</button>
            <button type="button" data-phase="call" aria-pressed="false">Calls</button>
            <button type="button" data-phase="result" aria-pressed="false">Flagged results</button>
          </div>
          <div class="section-tools">
            <span class="help-inline" id="approvals-hints" hidden><span class="kbd">j</span> <span class="kbd">k</span> select &nbsp; <span class="kbd">a</span> approve &nbsp; <span class="kbd">d</span> deny</span>
            <span class="help-inline num" id="approvals-count"></span>
          </div>
        </div>
        <div id="approvals-list" class="stack"></div>
      </div>
    </main>

    <!-- VIEW 3: ACTIVITY (Full forensic audit log) -->
    <main class="view" id="activity" role="tabpanel" aria-labelledby="tab-activity" hidden>
      <div class="view-wide">
        <div class="section-head">
          <div class="seg" id="decision" role="group" aria-label="Filter by decision">
            <button type="button" data-v="" aria-pressed="true">All</button>
            <button type="button" data-v="allow" aria-pressed="false">Allowed</button>
            <button type="button" data-v="deny" aria-pressed="false">Denied</button>
          </div>
          <select class="field" id="server-filter" aria-label="Filter by server" style="min-width:140px">
            <option value="">All servers</option>
          </select>
          <div class="search-wrap">
            <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
            <input class="search" id="search" type="search" placeholder="Search server, tool, reason&hellip;" aria-label="Search activity" autocomplete="off">
            <span class="kbd">/</span>
          </div>
          <div class="section-tools">
            <span class="help-inline num" id="audit-count"></span>
          </div>
        </div>

        <div class="card table-wrap">
          <table class="audit-tbl">
            <thead><tr>
              <th>Time</th><th>Server / Tool</th><th>Decision</th><th>Why</th><th class="c-flags">Flags</th><th class="dur">Duration</th>
            </tr></thead>
            <tbody id="audit"></tbody>
          </table>
          <div id="audit-empty"></div>
        </div>
      </div>
    </main>

    <!-- VIEW 3: POLICY (Rules in order + YAML + Simulation rail) -->
    <main class="view" id="policy" role="tabpanel" aria-labelledby="tab-policy" hidden>
      <div class="view-inner" style="gap:16px">
        <div class="policy-intro">
          <p>Edit your rules, preview what would have changed against your recorded history, then apply. Nothing is saved until you click Apply.</p>
          <ol class="steps" id="steps" aria-label="Progress">
            <li data-step="1"><span class="n">1</span><span class="lbl">Edit</span></li>
            <li data-step="2"><span class="n">2</span><span class="lbl">Preview</span></li>
            <li data-step="3"><span class="n">3</span><span class="lbl">Apply</span></li>
          </ol>
        </div>

        <div id="pmsg" aria-live="polite"></div>

        <div class="policy-grid">
          <div class="card editor-card">
            <div class="editor-bar">
              <div class="seg" id="mode" role="group" aria-label="Editor mode">
                <button type="button" data-v="simple" aria-pressed="true">Simple</button>
                <button type="button" data-v="yaml" aria-pressed="false">YAML</button>
              </div>
              <span class="editor-file" id="fname" hidden>nodgate.yaml</span>
              <span class="unsaved" id="unsaved" hidden>Unsaved edits</span>
            </div>
            <div id="simple"></div>
            <textarea id="yaml" spellcheck="false" aria-label="Policy YAML" hidden></textarea>
            <div class="editor-foot">
              <button type="button" class="btn primary" id="preview">Preview changes</button>
              <button type="button" class="btn success" id="apply" disabled>Apply</button>
              <button type="button" class="btn ghost" id="reload">Reload from file</button>
              <span class="hint">Ctrl/Cmd + Enter to preview</span>
            </div>
          </div>

          <div class="card sim-panel" id="presult"></div>
        </div>
      </div>
    </main>

    <!-- VIEW 4: SERVERS (Synthesized catalog & telemetry) -->
    <main class="view" id="servers" role="tabpanel" aria-labelledby="tab-servers" hidden>
      <div class="view-inner" style="gap:14px">
        <div class="section-head">
          <span class="section-help" id="servers-summary" style="margin:0">Discovered MCP servers and tool call breakdown.</span>
        </div>
        <div class="servers-grid" id="servers-grid"></div>
      </div>
    </main>
  </div>
</div>

<!-- slide-over inspector drawer -->
<div class="drawer-backdrop" id="drawer-backdrop"></div>
<aside class="drawer" id="drawer" aria-label="Call inspector" aria-hidden="true">
  <div class="drawer-head">
    <div style="flex:1;min-width:0">
      <h2 class="drawer-title" id="drawer-title"></h2>
      <div class="drawer-sub" id="drawer-sub"></div>
    </div>
    <button type="button" class="icon-btn bordered" id="drawer-close" aria-label="Close inspector" title="Close (Esc)">
      <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
    </button>
  </div>
  <div class="drawer-body" id="drawer-body"></div>
  <div class="drawer-foot" id="drawer-foot"></div>
</aside>

<!-- keyboard shortcuts modal -->
<div class="modal-backdrop" id="kbd-modal" hidden>
  <div class="modal" role="dialog" aria-modal="true" aria-labelledby="kbd-title">
    <div class="modal-head">
      <h3 id="kbd-title">Keyboard shortcuts</h3>
      <button type="button" class="icon-btn" id="kbd-close" aria-label="Close">
        <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
      </button>
    </div>
    <div class="klist">
      <div class="krow"><span>Switch views</span><span class="keys"><span class="kbd">1</span><span class="kbd">2</span><span class="kbd">3</span><span class="kbd">4</span><span class="kbd">5</span></span></div>
      <div class="krow"><span>Focus activity search</span><span class="keys"><span class="kbd">/</span></span></div>
      <div class="krow"><span>Move selection down / up</span><span class="keys"><span class="kbd">j</span><span class="kbd">k</span></span></div>
      <div class="krow"><span>Approve selected pending call</span><span class="keys"><span class="kbd">a</span></span></div>
      <div class="krow"><span>Deny selected pending call</span><span class="keys"><span class="kbd">d</span></span></div>
      <div class="krow"><span>Inspect selected activity row</span><span class="keys"><span class="kbd">Enter</span></span></div>
      <div class="krow"><span>Preview policy changes</span><span class="keys"><span class="kbd">Ctrl</span><span class="kbd">Enter</span></span></div>
      <div class="krow"><span>Close drawer or dialog</span><span class="keys"><span class="kbd">Esc</span></span></div>
      <div class="krow"><span>Toggle shortcuts overlay</span><span class="keys"><span class="kbd">?</span></span></div>
    </div>
  </div>
</div>

<div id="toasts" aria-live="polite"></div>

<script>
const $ = (id) => document.getElementById(id);

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

const ICONS = {
  check: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
  alert: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg>',
  inbox: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5h13l3.5 7v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z"/></svg>',
  search: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  play: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4v16l14-8z"/></svg>',
  sun: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  moon: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
  up: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>',
  down: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
  copy: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>',
  trash: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/></svg>',
  x: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  grip: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" style="width:13px;height:13px"><circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/></svg>',
  chevRight: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" style="width:14px;height:14px"><path d="m9 18 6-6-6-6"/></svg>',
  chevDown: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" style="width:14px;height:14px"><path d="m6 9 6 6 6-6"/></svg>',
  server: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="6" rx="1.5"/><rect x="3" y="14" width="18" height="6" rx="1.5"/><path d="M7 7h.01M7 17h.01"/></svg>',
};

// ---- theme ----
function effectiveTheme() {
  const t = document.documentElement.getAttribute("data-theme");
  if (t) return t;
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}
function paintThemeIcon() {
  const icon = effectiveTheme() === "light" ? ICONS.moon : ICONS.sun;
  $("theme").innerHTML = icon;
  $("theme-mobile").innerHTML = icon;
}
function setTheme(t) {
  document.documentElement.setAttribute("data-theme", t);
  try { localStorage.setItem("nodgate-theme", t); } catch (e) { /* storage unavailable */ }
  paintThemeIcon();
}
(function initTheme() {
  try {
    const t = localStorage.getItem("nodgate-theme");
    if (t === "light" || t === "dark") document.documentElement.setAttribute("data-theme", t);
  } catch (e) { /* storage unavailable */ }
  paintThemeIcon();
})();
$("theme").onclick = () => setTheme(effectiveTheme() === "light" ? "dark" : "light");
$("theme-mobile").onclick = () => setTheme(effectiveTheme() === "light" ? "dark" : "light");

// ---- helpers ----
function decClass(d) { return d === "allow" ? "ok" : d === "deny" ? "bad" : "warn"; }

function ago(ts) {
  const s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (s < 5) return "just now";
  if (s < 60) return s + "s ago";
  if (s < 3600) return Math.floor(s / 60) + "m ago";
  if (s < 86400) return Math.floor(s / 3600) + "h ago";
  return Math.floor(s / 86400) + "d ago";
}

function waitText(created) {
  const s = Math.max(0, Math.floor((Date.now() - created) / 1000));
  return "waiting " + (s < 60 ? s + "s" : Math.floor(s / 60) + "m " + (s % 60) + "s");
}

function prettyJson(s) {
  try { return JSON.stringify(JSON.parse(s), null, 2); } catch (e) { return s == null ? "" : String(s); }
}

function flagKind(f) {
  if (f.indexOf("secret:") === 0 || f.indexOf("path:") === 0) return "bad";
  if (f.indexOf("injection:") === 0 || f.indexOf("tool:") === 0) return "warn";
  return "";
}

function chips(flags) {
  if (!flags || !flags.length) return '<span class="muted">&mdash;</span>';
  return '<span class="chips">' + flags.map((f) => {
    const k = flagKind(f);
    return '<span class="chip' + (k ? " " + k : "") + '">' + esc(f) + "</span>";
  }).join("") + "</span>";
}

function emptyState(icon, title, body, compact) {
  return '<div class="empty' + (compact ? " compact" : "") + '">' + ICONS[icon] +
    "<strong>" + esc(title) + "</strong><span>" + esc(body) + "</span></div>";
}

function toast(msg) {
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = msg;
  $("toasts").appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

function copyText(text, btn) {
  const done = () => {
    if (btn) {
      const old = btn.textContent;
      btn.textContent = "Copied";
      setTimeout(() => { btn.textContent = old; }, 1200);
    }
    toast("Copied to clipboard");
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => toast("Could not copy"));
  } else {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); done(); } catch (e) { toast("Could not copy"); }
    ta.remove();
  }
}

// Rewrites a list only when it changed, so a refresh does not reset scrolling or focus.
const drawn = {};
function draw(id, html) {
  if (drawn[id] === html) return;
  drawn[id] = html;
  $(id).innerHTML = html;
}

// ---- state ----
const HOME_PENDING_LIMIT = 2;
let currentTab = "live";
let pendingList = [];
let approvalPhaseFilter = "";
let selectedPendingId = null;
let alertsList = [];
let suggestionsList = [];
let auditRows = [];
let allAuditRows = [];
let decisionFilter = "";
let serverFilter = "";
let searchText = "";
let activeAuditId = null;
let lastSyncTs = 0;
let catalog = { servers: {} };

// ---- navigation ----
const TAB_META = {
  live: { title: "Home", sub: "Overview, alerts, suggestions and recent calls" },
  approvals: { title: "Approvals", sub: "Every call waiting for your decision" },
  activity: { title: "Activity", sub: "Audit trail across all clients and servers" },
  policy: { title: "Policy", sub: "First match wins" },
  servers: { title: "Servers", sub: "Servers and tools nodgate has seen" },
};

function showTab(name) {
  currentTab = name;
  ["live", "approvals", "activity", "policy", "servers"].forEach((t) => {
    $(t).hidden = t !== name;
    $("tab-" + t).setAttribute("aria-selected", String(t === name));
  });
  document.querySelectorAll("#mobile-nav button").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.getAttribute("data-tab") === name));
  });
  $("page-title").textContent = TAB_META[name].title;
  $("page-sub").textContent = TAB_META[name].sub;
  if (name === "live" || name === "approvals") renderPending(pendingList);
  if (name === "policy" && !policyLoaded) loadPolicy();
  if (name === "servers") renderServers();
  if (name === "activity") renderAudit();
}

$("tab-live").onclick = () => showTab("live");
$("tab-approvals").onclick = () => showTab("approvals");
$("tab-activity").onclick = () => showTab("activity");
$("tab-policy").onclick = () => showTab("policy");
$("tab-servers").onclick = () => showTab("servers");
$("btn-view-all").onclick = () => showTab("activity");
$("btn-open-queue").onclick = () => showTab("approvals");
$("btn-more-queue").onclick = () => showTab("approvals");
$("btn-refresh").onclick = () => refresh();
$("mobile-nav").addEventListener("click", (ev) => {
  const b = ev.target.closest("button[data-tab]");
  if (b) showTab(b.getAttribute("data-tab"));
});
$("approval-phase").addEventListener("click", (ev) => {
  const b = ev.target.closest("button[data-phase]");
  if (!b) return;
  approvalPhaseFilter = b.getAttribute("data-phase");
  document.querySelectorAll("#approval-phase button").forEach((x) => {
    x.setAttribute("aria-pressed", String(x === b));
  });
  renderPending(pendingList);
});

// ---- telemetry & pure-SVG stacked Traffic Profile chart ----
function fmtHm(ts) {
  const d = new Date(ts);
  const pad = (n) => (n < 10 ? "0" + n : String(n));
  return pad(d.getHours()) + ":" + pad(d.getMinutes());
}

function sparklineSvg(rows) {
  const count = 12;
  const buckets = Array.from({ length: count }, () => ({ ok: 0, warn: 0, bad: 0, total: 0 }));
  const now = Date.now();
  const windowMs = 60 * 60 * 1000;
  let oldest = now - windowMs;
  if (rows.length > 0) {
    const minTs = rows.reduce((m, r) => (r.ts < m ? r.ts : m), rows[0].ts);
    if (minTs < oldest) oldest = minTs;
  }
  const span = Math.max(60000, now - oldest);
  const step = span / count;
  rows.forEach((r) => {
    const ratio = (r.ts - oldest) / span;
    const idx = Math.max(0, Math.min(count - 1, Math.floor(ratio * count)));
    const b = buckets[idx];
    b.total++;
    if (r.decision === "allow") b.ok++;
    else if (r.decision === "deny") b.bad++;
    else b.warn++;
  });
  const actualMax = Math.max.apply(null, buckets.map((b) => b.total));
  // Dynamic floor so a quiet hour with 1 call looks like a small tick instead of a 100% barcode.
  const yMax = Math.max(4, actualMax);
  const w = 264;
  const h = 48;
  const plotTop = 4;
  const plotBottom = 44;
  const plotH = plotBottom - plotTop;
  const bw = 14;
  const gap = (w - bw * count) / (count - 1);
  const midY = (plotTop + plotH / 2).toFixed(1);

  let shapes = '<line x1="0" y1="' + plotBottom + '" x2="' + w + '" y2="' + plotBottom + '" stroke="var(--border-strong)" stroke-width="1"/>';
  shapes += '<line x1="0" y1="' + midY + '" x2="' + w + '" y2="' + midY + '" stroke="var(--border)" stroke-width="1" stroke-dasharray="3 3"/>';

  buckets.forEach((b, i) => {
    const x = (i * (bw + gap)).toFixed(1);
    const t0 = fmtHm(oldest + i * step);
    const t1 = fmtHm(oldest + (i + 1) * step);
    const parts = [];
    if (b.ok) parts.push(b.ok + " allowed");
    if (b.bad) parts.push(b.bad + " denied");
    if (b.warn) parts.push(b.warn + " asked");
    const tip = t0 + " to " + t1 + " — " + (b.total ? parts.join(", ") : "no calls");

    if (b.total === 0) {
      shapes += '<g><title>' + esc(tip) + '</title><rect x="' + x + '" y="' + (plotBottom - 2) + '" width="' + bw + '" height="2" rx="1" fill="var(--border-strong)" fill-opacity="0.55"/></g>';
      return;
    }
    let yCursor = plotBottom;
    const drawSeg = (n, fill) => {
      if (!n) return "";
      const rawH = (n / yMax) * plotH;
      const sh = Math.max(3, Math.round(rawH));
      yCursor -= sh;
      return '<rect x="' + x + '" y="' + Math.max(plotTop, yCursor) + '" width="' + bw + '" height="' + Math.max(2, sh - 1) + '" rx="2" fill="' + fill + '"/>';
    };
    shapes += "<g><title>" + esc(tip) + "</title>" +
      drawSeg(b.ok, "var(--ok-solid)") +
      drawSeg(b.warn, "var(--warn-solid)") +
      drawSeg(b.bad, "var(--bad-solid)") +
      "</g>";
  });

  const label = span <= 3600000 ? "last 60m" : "last " + Math.round(span / 3600000) + "h";
  const summary = rows.length + " calls over " + label + "; busiest bucket has " + actualMax + (actualMax === 1 ? " call." : " calls.");
  return {
    svg: '<svg class="spark-svg" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="' + esc(summary) + '">' +
      "<title>Traffic profile</title><desc>" + esc(summary) + "</desc>" + shapes + "</svg>",
    left: fmtHm(oldest),
    mid: "peak " + actualMax + (actualMax === 1 ? " call" : " calls") + " (" + label + ")",
    right: "now",
  };
}

function ratioBar(ok, bad, warn) {
  const sum = ok + bad + warn;
  if (sum === 0) return '<div class="ratio-bar" role="img" aria-label="No calls recorded"><div class="seg-info" style="width:100%"></div></div>';
  const lbl = ok + " allowed, " + bad + " denied" + (warn ? ", " + warn + " other" : "");
  return '<div class="ratio-bar" role="img" aria-label="' + esc(lbl) + '">' +
    (ok ? '<div class="seg-ok" style="width:' + ((ok / sum) * 100).toFixed(1) + '%"></div>' : "") +
    (bad ? '<div class="seg-bad" style="width:' + ((bad / sum) * 100).toFixed(1) + '%"></div>' : "") +
    (warn ? '<div class="seg-warn" style="width:' + ((warn / sum) * 100).toFixed(1) + '%"></div>' : "") +
    "</div>";
}

function jumpDecision(v) {
  decisionFilter = v;
  document.querySelectorAll("#decision button").forEach((x) => {
    x.setAttribute("aria-pressed", String(x.getAttribute("data-v") === v));
  });
  showTab("activity");
  refresh();
}

function renderTelemetry(all, pendingCount) {
  const total = all.length;
  const allowed = all.filter((r) => r.decision === "allow").length;
  const denied = all.filter((r) => r.decision === "deny").length;
  const asked = total - allowed - denied;
  const pct = (n) => (total ? Math.round((n / total) * 100) + "%" : "0%");
  const spark = sparklineSvg(all);
  const srvs = new Set(all.map((r) => r.server).filter((s) => s !== "unknown"));
  Object.keys(catalog.servers).forEach((s) => srvs.add(s));

  $("telemetry").innerHTML =
    '<button type="button" class="metric" data-jump="all">' +
      '<div class="metric-k"><span class="dot info"></span>Total calls</div>' +
      '<div class="metric-v">' + esc(total) + "</div>" +
      ratioBar(allowed, denied, asked) +
    "</button>" +
    '<button type="button" class="metric" data-jump="allow">' +
      '<div class="metric-k"><span class="dot ok"></span>Allowed</div>' +
      '<div class="metric-v">' + esc(allowed) + "</div>" +
      '<div class="metric-s">' + esc(pct(allowed)) + " of calls</div>" +
    "</button>" +
    '<button type="button" class="metric" data-jump="deny">' +
      '<div class="metric-k"><span class="dot bad"></span>Denied</div>' +
      '<div class="metric-v">' + esc(denied) + "</div>" +
      '<div class="metric-s">' + esc(pct(denied)) + " blocked</div>" +
    "</button>" +
    '<button type="button" class="metric" data-jump="approvals">' +
      '<div class="metric-k"><span class="dot warn"></span>Waiting</div>' +
      '<div class="metric-v" style="' + (pendingCount ? "color:var(--warn)" : "") + '">' + esc(pendingCount) + "</div>" +
      '<div class="metric-s">' + esc(srvs.size) + (srvs.size === 1 ? " server" : " servers") + "</div>" +
    "</button>" +
    '<div class="metric">' +
      '<div class="spark-head"><div class="metric-k">Traffic profile</div>' +
        '<div class="spark-legend"><span><i class="ok"></i>Allow</span><span><i class="bad"></i>Deny</span></div></div>' +
      spark.svg +
      '<div class="spark-foot"><span>' + esc(spark.left) + "</span><span>" + esc(spark.mid) + "</span><span>" + esc(spark.right) + "</span></div>" +
    "</div>";
}

$("telemetry").addEventListener("click", (ev) => {
  const b = ev.target.closest("button[data-jump]");
  if (!b) return;
  const target = b.getAttribute("data-jump");
  if (target === "approvals") showTab("approvals");
  else if (target === "all") jumpDecision("");
  else jumpDecision(target);
});

// ---- pending approvals ----
async function act(id, action) {
  try {
    const r = await fetch("/api/pending/" + encodeURIComponent(id), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: action }),
    });
    if (!r.ok) { toast("Approval already resolved or expired"); return; }
    const label = {
      approve: "Approved once",
      deny: "Denied",
      always_allow: "Added allow rule & approved",
      always_deny: "Added block rule & denied",
    }[action] || action;
    toast(label);
    if (action === "always_allow" || action === "always_deny") policyLoaded = false;
  } catch (e) {
    toast("Could not reach gateway");
  }
  refresh();
}

function pendingCard(p) {
  const phase = p.phase === "result" ? "flagged result" : "call";
  const selected = p.id === selectedPendingId ? " is-selected" : "";
  const elapsed = Math.min(100, Math.round((Math.max(0, Date.now() - p.createdTs) / 120000) * 100));
  const flags = p.flags.length
    ? '<div title="' + esc(p.flags.join(", ")) + '">' + chips(p.flags) + "</div>"
    : "";
  const pretty = esc(JSON.stringify(p.args, null, 2));
  return '<article class="card pcard pending-card' + selected + '" data-id="' + esc(p.id) + '">' +
    '<div class="wait-track"><div class="wait-fill" data-created-bar="' + esc(p.createdTs) + '" style="transform:scaleX(' + (elapsed / 100).toFixed(3) + ')"></div></div>' +
    '<div class="pcard-head">' +
      '<span class="pcard-title">' + esc(p.server) + '<span class="slash">/</span>' + esc(p.tool) + "</span>" +
      '<span class="pill warn">' + esc(phase) + "</span>" +
      '<span class="wait" data-created="' + esc(p.createdTs) + '">' + esc(waitText(p.createdTs)) + "</span>" +
    "</div>" +
    flags +
    (p.why ? '<p class="pcard-why">' + esc(p.why) + "</p>" : "") +
    '<div class="code-wrap"><pre class="code">' + pretty + '</pre><button type="button" class="copy-btn" data-copy-pending="1">Copy</button></div>' +
    '<div class="actions">' +
      '<button type="button" class="btn success" data-act="approve">Approve</button>' +
      '<button type="button" class="btn danger-outline" data-act="deny">Deny</button>' +
      '<span class="grow"></span><span class="sep-v"></span>' +
      '<button type="button" class="btn ghost" data-act="always_allow">Always allow</button>' +
      '<button type="button" class="btn ghost" data-act="always_deny">Always deny</button>' +
    "</div></article>";
}

function activePendingBox() {
  return currentTab === "approvals" ? $("approvals-list") : $("pending");
}
function visiblePending() {
  if (currentTab === "approvals") {
    return approvalPhaseFilter ? pendingList.filter((p) => p.phase === approvalPhaseFilter) : pendingList;
  }
  return pendingList.slice(0, HOME_PENDING_LIMIT);
}
function pendingCards() { return Array.from(activePendingBox().querySelectorAll(".pending-card")); }
function cardOf(id) { return pendingCards().find((c) => c.getAttribute("data-id") === id) || null; }

function syncPendingBox(box, list, emptyTitle, emptyBody) {
  if (!list.length) {
    box.innerHTML = '<div class="card">' + emptyState("check", emptyTitle, emptyBody, true) + "</div>";
    return;
  }
  // Cards still waiting are left alone, so a refresh keeps your scroll position and focus.
  const cards = Array.from(box.querySelectorAll(".pending-card"));
  if (!cards.length) box.innerHTML = "";
  cards.forEach((c) => {
    if (!list.some((p) => p.id === c.getAttribute("data-id"))) c.remove();
  });
  list.forEach((p) => {
    const existing = Array.from(box.querySelectorAll(".pending-card")).find((c) => c.getAttribute("data-id") === p.id);
    if (!existing) box.insertAdjacentHTML("beforeend", pendingCard(p));
    else existing.classList.toggle("is-selected", p.id === selectedPendingId);
  });
}

function renderPending(pending) {
  pendingList = pending;
  // The selection belongs to a call, not to a place in the list. When that call is answered
  // elsewhere the selection goes too, so a shortcut can never land on the call that moved up.
  if (!pending.some((p) => p.id === selectedPendingId)) selectedPendingId = null;

  const isQueue = currentTab === "approvals";
  const shown = visiblePending();
  // Keep .pending-card elements in the active container only so keyboard shortcuts and DOM queries never duplicate.
  if (isQueue) {
    $("pending").innerHTML = "";
    syncPendingBox(
      $("approvals-list"),
      shown,
      approvalPhaseFilter ? "Nothing in this filter" : "Queue is clear",
      approvalPhaseFilter ? "Switch back to All to see other waiting requests." : "Calls that require your approval appear here live.",
    );
  } else {
    $("approvals-list").innerHTML = "";
    syncPendingBox(
      $("pending"),
      shown,
      "Queue is clear",
      "Calls that require your approval appear here live.",
    );
  }

  const extra = Math.max(0, pending.length - HOME_PENDING_LIMIT);
  $("pending-count").textContent = pending.length ? "(" + pending.length + ")" : "";
  $("pending-hints").hidden = pending.length === 0;
  $("btn-open-queue").hidden = pending.length === 0;
  $("pending-more").hidden = extra === 0;
  $("pending-more-txt").textContent = extra + " more waiting in Approvals so Home stays uncluttered.";
  $("approvals-count").textContent = shown.length + (shown.length === 1 ? " request" : " requests");
  $("approvals-hints").hidden = shown.length === 0;

  const badge = $("live-badge");
  badge.textContent = pending.length;
  badge.hidden = pending.length === 0;
  document.title = pending.length ? "(" + pending.length + ") nodgate" : "nodgate";
}

function selectPending(id) {
  selectedPendingId = id;
  pendingCards().forEach((c) => c.classList.toggle("is-selected", c.getAttribute("data-id") === id));
}

// True when the line naming the server and tool is on screen.
function cardInView(c) {
  const head = c.querySelector(".pcard-head").getBoundingClientRect();
  const view = $(currentTab === "approvals" ? "approvals" : "live").getBoundingClientRect();
  return head.top >= Math.max(0, view.top) && head.bottom <= Math.min(window.innerHeight, view.bottom);
}
function revealCard(c) {
  c.scrollIntoView({ block: "nearest" });
  if (!cardInView(c)) c.scrollIntoView({ block: "start" });
}

function moveSelection(step) {
  const shown = visiblePending();
  if (!shown.length) return;
  const cur = shown.findIndex((p) => p.id === selectedPendingId);
  const next = cur < 0 ? 0 : Math.max(0, Math.min(shown.length - 1, cur + step));
  selectPending(shown[next].id);
  revealCard(cardOf(selectedPendingId));
}

// A shortcut only answers a call that was picked on purpose and can be seen right now.
function answerSelected(action) {
  const c = selectedPendingId && cardOf(selectedPendingId);
  if (!c) { toast("Press j or click a call to select it first"); return; }
  if (!cardInView(c)) {
    revealCard(c);
    toast("Check this call, then press the key again");
    return;
  }
  act(selectedPendingId, action);
}

function bindPendingBox(box) {
  box.addEventListener("click", (ev) => {
    const c = ev.target.closest(".pending-card");
    if (!c) return;
    const id = c.getAttribute("data-id");
    const cp = ev.target.closest("button[data-copy-pending]");
    if (cp) {
      const p = pendingList.find((x) => x.id === id);
      if (p) copyText(JSON.stringify(p.args, null, 2), cp);
      return;
    }
    const btn = ev.target.closest("button[data-act]");
    if (btn) act(id, btn.getAttribute("data-act"));
    else selectPending(id);
  });
}
bindPendingBox($("pending"));
bindPendingBox($("approvals-list"));

// ---- tool alerts ----
let blockedToolFps = [];
try { blockedToolFps = JSON.parse(localStorage.getItem("nodgate-blocked-tools") || "[]"); } catch (e) { /* storage unavailable */ }
let showBlockedAlerts = false;

function alertKey(a) {
  return a.server + "/" + a.tool + "@" + (a.fingerprint || "");
}
function saveBlockedToolFps() {
  try { localStorage.setItem("nodgate-blocked-tools", JSON.stringify(blockedToolFps.slice(-200))); } catch (e) { /* storage unavailable */ }
}

function alertCard(a) {
  const rejected = blockedToolFps.indexOf(alertKey(a)) !== -1;
  const what = rejected ? "blocked by you" : (a.kind === "changed" ? "changed since pinned" : "suspicious definition");
  const state = a.blocked ? "Hidden from the agent until you trust it." : "Still visible to the agent (warn mode).";
  return '<article class="card pcard alert-card" data-server="' + esc(a.server) + '" data-tool="' + esc(a.tool) + '" data-fp="' + esc(a.fingerprint || "") + '">' +
    '<div class="pcard-head">' +
      '<span class="pcard-title">' + esc(a.server) + '<span class="slash">/</span>' + esc(a.tool) + "</span>" +
      '<span class="pill ' + (a.blocked || rejected ? "bad" : "warn") + '">' + esc(what) + "</span>" +
    "</div>" +
    (a.flags.length ? "<div>" + chips(a.flags) + "</div>" : "") +
    '<pre class="code">' + esc(a.description || "(no description)") + "</pre>" +
    '<div class="actions"><span class="help-inline">' + esc(state) + '</span><span class="grow"></span>' +
    (rejected
      ? ""
      : '<button type="button" class="btn danger-outline" data-block-tool="1">Block this tool</button>') +
    '<button type="button" class="btn" data-trust="1">Trust this version</button></div></article>';
}

function renderToolAlerts(alerts) {
  alertsList = alerts;
  const active = alerts.filter((a) => blockedToolFps.indexOf(alertKey(a)) === -1);
  const blockedCount = alerts.length - active.length;
  const shown = showBlockedAlerts ? alerts : active;
  $("tool-alerts-section").hidden = alerts.length === 0;
  draw("tool-alerts", shown.map(alertCard).join(""));
  $("tool-alerts-count").textContent = active.length ? "(" + active.length + ")" : "";
  $("servers-alert-dot").hidden = active.length === 0;
  const toggle = $("toggle-blocked-alerts");
  toggle.hidden = blockedCount === 0;
  toggle.textContent = showBlockedAlerts
    ? "Hide blocked"
    : "Show blocked (" + blockedCount + ")";
}

$("toggle-blocked-alerts").addEventListener("click", () => {
  showBlockedAlerts = !showBlockedAlerts;
  renderToolAlerts(alertsList);
});

async function blockAlertedTool(a) {
  try {
    const res = await fetch("/api/policy");
    if (!res.ok) {
      toast(res.status === 404 ? "Could not add rule (no config file)" : "Could not read policy");
      return;
    }
    const cur = await res.json();
    if (!cur.rules) {
      toast("Fix errors in Policy tab before blocking from here");
      return;
    }
    const rulesDoc = cur.rules;
    const already = rulesDoc.policies.some((p) =>
      p.action === "deny" &&
      p.match && p.match.server === a.server && p.match.tool === a.tool &&
      !p.match.args && p.match.args_contain_secret === undefined && p.match.result_has_injection === undefined
    );
    let msg;
    if (!already) {
      rulesDoc.policies.unshift({ match: { server: a.server, tool: a.tool }, action: "deny" });
      const applyRes = await fetch("/api/policy/apply", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ rules: rulesDoc, hash: cur.hash }),
      });
      if (!applyRes.ok) {
        let err = "Could not save deny rule";
        try { const j = await applyRes.json(); if (j && j.error) err = j.error; } catch (e) { /* keep default */ }
        toast(err);
        return;
      }
      policyLoaded = false;
      msg = a.blocked
        ? "Blocked " + a.server + " / " + a.tool + " in nodgate.yaml"
        : "Deny rule added for " + a.server + " / " + a.tool + " (calls blocked; description still visible in warn mode)";
    } else {
      msg = a.server + " / " + a.tool + " already has a deny rule";
    }
    const k = alertKey(a);
    if (blockedToolFps.indexOf(k) === -1) {
      blockedToolFps.push(k);
      saveBlockedToolFps();
    }
    toast(msg);
    refresh();
  } catch (e) {
    toast("Could not reach gateway");
  }
}

$("tool-alerts").addEventListener("click", async (ev) => {
  const blockBtn = ev.target.closest("button[data-block-tool]");
  const trustBtn = ev.target.closest("button[data-trust]");
  const c = (blockBtn || trustBtn) && (blockBtn || trustBtn).closest(".pcard");
  if (!c) return;
  const server = c.getAttribute("data-server");
  const tool = c.getAttribute("data-tool");
  const fp = c.getAttribute("data-fp") || "";
  if (blockBtn) {
    const a = alertsList.find((x) => x.server === server && x.tool === tool) || { server: server, tool: tool, fingerprint: fp, blocked: false };
    blockBtn.disabled = true;
    await blockAlertedTool(a);
    blockBtn.disabled = false;
    return;
  }
  await fetch("/api/tools/trust", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ server: server, tool: tool }),
  });
  const k = alertKey({ server: server, tool: tool, fingerprint: fp });
  blockedToolFps = blockedToolFps.filter((x) => x !== k);
  saveBlockedToolFps();
  toast("Trusted tool version");
  refresh();
});

// ---- suggested rules ----
let dismissed = [];
try { dismissed = JSON.parse(localStorage.getItem("nodgate-dismissed") || "[]"); } catch (e) { /* storage unavailable */ }

function suggestCard(s) {
  const saves = "Would have saved " + s.saves + (s.saves === 1 ? " approval." : " approvals.");
  return '<article class="card pcard suggest-card" data-id="' + esc(s.id) + '">' +
    '<div class="pcard-head">' +
      '<span class="pcard-title">' + esc(s.rule.match.server) + '<span class="slash">/</span>' + esc(s.rule.match.tool) + "</span>" +
      '<span class="pill ' + decClass(s.rule.action) + '">' + (s.rule.action === "allow" ? "allow" : "block") + "</span>" +
    "</div>" +
    '<p class="pcard-why">' + esc(s.text) + "</p>" +
    '<div class="actions"><span class="help-inline">' + esc(saves) + '</span><span class="grow"></span>' +
    '<button type="button" class="btn ghost" data-sug="skip">Not now</button>' +
    '<button type="button" class="btn primary" data-sug="add">Add rule</button></div></article>';
}

function renderSuggestions(list) {
  suggestionsList = list;
  const shown = list.filter((s) => dismissed.indexOf(s.id) === -1);
  $("suggest-section").hidden = shown.length === 0;
  draw("suggest", shown.map(suggestCard).join(""));
  $("suggest-count").textContent = shown.length ? "(" + shown.length + ")" : "";
}

$("suggest").addEventListener("click", async (ev) => {
  const btn = ev.target.closest("button[data-sug]");
  const c = btn && btn.closest(".pcard");
  if (!c) return;
  const id = c.getAttribute("data-id");
  if (btn.getAttribute("data-sug") === "skip") {
    dismissed.push(id);
    try { localStorage.setItem("nodgate-dismissed", JSON.stringify(dismissed.slice(-200))); } catch (e) { /* storage unavailable */ }
  } else {
    const r = await fetch("/api/suggestions/apply", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: id }),
    });
    toast(r.ok ? "Rule added to nodgate.yaml" : "That suggestion no longer applies");
    policyLoaded = false;
  }
  refresh();
});

function tickWaits() {
  document.querySelectorAll(".wait[data-created]").forEach((el) => {
    el.textContent = waitText(Number(el.getAttribute("data-created")));
  });
  document.querySelectorAll(".wait-fill[data-created-bar]").forEach((el) => {
    const pct = Math.min(100, Math.round((Math.max(0, Date.now() - Number(el.getAttribute("data-created-bar"))) / 120000) * 100));
    el.style.transform = "scaleX(" + (pct / 100).toFixed(3) + ")";
  });
  if (lastSyncTs) $("last-sync").textContent = "Updated " + ago(lastSyncTs);
}
setInterval(tickWaits, 1000);

// ---- activity table + slide-over inspector ----
function matchesAuditFilter(r) {
  if (serverFilter && r.server !== serverFilter) return false;
  if (!searchText) return true;
  const hay = [r.server, r.tool, r.why || "", r.reason || "", r.flags.join(" ")].join(" ").toLowerCase();
  return hay.indexOf(searchText) !== -1;
}

function auditRow(r) {
  const active = r.id === activeAuditId ? " is-active" : "";
  const why = esc(r.why || r.reason || (r.ruleIndex != null ? "rule #" + r.ruleIndex : ""));
  const dur = r.durationMs == null ? "" : esc(r.durationMs) + " ms";
  return '<tr class="row' + active + '" tabindex="0" role="button" data-id="' + esc(r.id) + '">' +
    '<td class="t" title="' + esc(new Date(r.ts).toLocaleString()) + '">' + esc(ago(r.ts)) + "</td>" +
    '<td class="target"><span class="srv">' + esc(r.server) + '</span><span class="sep">/</span><span class="tl">' + esc(r.tool) + "</span></td>" +
    '<td><span class="pill ' + decClass(r.decision) + '">' + esc(r.decision) + "</span></td>" +
    '<td class="why">' + why + "</td>" +
    '<td class="c-flags" title="' + esc(r.flags.join(", ")) + '">' + chips(r.flags) + "</td>" +
    '<td class="dur">' + dur + "</td></tr>";
}

function updateServerFilterOptions() {
  const names = new Set();
  allAuditRows.forEach((r) => { if (r.server && r.server !== "unknown") names.add(r.server); });
  Object.keys(catalog.servers).forEach((s) => names.add(s));
  const sorted = Array.from(names).sort();
  const sel = $("server-filter");
  const cur = sel.value;
  sel.innerHTML = '<option value="">All servers</option>' +
    sorted.map((s) => '<option value="' + esc(s) + '"' + (s === cur ? " selected" : "") + ">" + esc(s) + "</option>").join("");
}

function filteredAuditRows() {
  return auditRows.filter(matchesAuditFilter);
}

function renderAudit() {
  const rows = filteredAuditRows();
  $("audit").innerHTML = rows.map(auditRow).join("");
  $("audit-count").textContent = rows.length + (rows.length === 1 ? " call" : " calls");
  $("audit-empty").innerHTML = rows.length ? "" : (auditRows.length
    ? emptyState("search", "No matching activity", "Try clearing your search or server filter.", true)
    : emptyState("inbox", "No activity yet", "Tool calls through nodgate will appear here.", true));

  const recent = allAuditRows.slice(0, 5);
  $("audit-recent").innerHTML = recent.map(auditRow).join("");
  $("audit-recent-empty").innerHTML = recent.length ? "" :
    emptyState("inbox", "No activity yet", "Tool calls through nodgate will appear here.", true);
}

function findAudit(id) {
  return allAuditRows.find((r) => r.id === id) || auditRows.find((r) => r.id === id) || null;
}

function openInspector(id) {
  const r = findAudit(id);
  if (!r) return;
  activeAuditId = id;
  $("drawer-title").innerHTML = esc(r.server) + ' <span class="muted">/</span> ' + esc(r.tool);
  $("drawer-sub").innerHTML =
    '<span class="pill ' + decClass(r.decision) + '">' + esc(r.decision) + "</span>" +
    "<span>" + esc(new Date(r.ts).toLocaleString()) + "</span>";

  let html = "";
  if (r.policyDecision != null) {
    html += '<div><div class="drawer-sec-k">Decision pipeline</div>' +
      '<div class="pipeline-strip">' +
        '<span class="pipeline-step">Policy <span class="pill ' + decClass(r.policyDecision) + '">' + esc(r.policyDecision) + "</span></span>" +
        '<span class="muted">&rarr;</span>' +
        '<span class="pipeline-step">Final <span class="pill ' + decClass(r.decision) + '">' + esc(r.decision) + "</span></span>" +
      "</div></div>";
  }

  const whyText = r.why || r.reason || (r.ruleIndex != null ? "Matched rule #" + r.ruleIndex : "No reason recorded");
  html += '<div><div class="drawer-sec-k">Explanation</div><div style="font-size:12.5px;color:var(--text-2)">' + esc(whyText) + "</div></div>";

  if (r.flags && r.flags.length) {
    html += '<div><div class="drawer-sec-k">Flags</div>' + chips(r.flags) + "</div>";
  }

  if (r.error) {
    html += '<div><div class="drawer-sec-k">Error</div><div class="callout err"><pre>' + esc(r.error) + "</pre></div></div>";
  }

  html += '<div><div class="drawer-sec-k">Arguments</div>' +
    '<div class="code-wrap"><pre class="code" id="insp-args">' + esc(prettyJson(r.argsJson)) + '</pre>' +
    '<button type="button" class="copy-btn" data-copy-target="args">Copy</button></div></div>';

  if (r.ruleJson) {
    html += '<div><div class="drawer-sec-k">Rule snapshot</div>' +
      '<div class="code-wrap"><pre class="code" id="insp-rule">' + esc(prettyJson(r.ruleJson)) + '</pre>' +
      '<button type="button" class="copy-btn" data-copy-target="rule">Copy</button></div></div>';
  } else if (r.ruleIndex != null) {
    html += '<div><div class="drawer-sec-k">Rule</div><span class="chip">rule #' + esc(r.ruleIndex + 1) + "</span></div>";
  }

  html += '<div><div class="drawer-sec-k">Metadata</div><div class="meta-grid">' +
    '<div class="meta-cell"><span class="k">Duration</span><span class="v">' + esc(r.durationMs == null ? "—" : r.durationMs + " ms") + "</span></div>" +
    '<div class="meta-cell"><span class="k">Forwarded</span><span class="v">' + (r.forwarded ? "yes" : "no") + "</span></div>" +
    '<div class="meta-cell"><span class="k">Approval</span><span class="v">' + esc(r.approvalActor || "none") + (r.approvalMs != null ? " (" + esc(r.approvalMs) + " ms)" : "") + "</span></div>" +
    '<div class="meta-cell"><span class="k">Result size</span><span class="v">' + esc(r.resultBytes == null ? "—" : r.resultBytes + " B") + "</span></div>" +
    '<div class="meta-cell"><span class="k">Reason code</span><span class="v">' + esc(r.reason || "—") + "</span></div>" +
    '<div class="meta-cell"><span class="k">Call ID</span><span class="v">' + esc(String(r.id).slice(0, 12)) + "</span></div>" +
  "</div></div>";

  $("drawer-body").innerHTML = html;
  $("drawer-foot").innerHTML =
    '<button type="button" class="btn sm" id="insp-filter-srv">Filter ' + esc(r.server) + "</button>" +
    '<button type="button" class="btn sm ghost" id="insp-copy-json">Copy full JSON</button>' +
    '<button type="button" class="btn sm ghost" id="insp-go-policy" style="margin-left:auto">Edit policy</button>';

  $("insp-filter-srv").onclick = () => {
    serverFilter = r.server;
    $("server-filter").value = r.server;
    showTab("activity");
    renderAudit();
  };
  $("insp-copy-json").onclick = (ev) => copyText(JSON.stringify(r, null, 2), ev.currentTarget);
  $("insp-go-policy").onclick = () => { closeInspector(); showTab("policy"); };

  $("drawer").classList.add("open");
  $("drawer").setAttribute("aria-hidden", "false");
  $("drawer-backdrop").classList.add("open");
  renderAudit();
}

function closeInspector() {
  activeAuditId = null;
  $("drawer").classList.remove("open");
  $("drawer").setAttribute("aria-hidden", "true");
  $("drawer-backdrop").classList.remove("open");
  renderAudit();
}

$("drawer-close").onclick = closeInspector;
$("drawer-backdrop").onclick = closeInspector;
$("drawer-body").addEventListener("click", (ev) => {
  const b = ev.target.closest("button[data-copy-target]");
  if (!b) return;
  const r = findAudit(activeAuditId);
  if (!r) return;
  const which = b.getAttribute("data-copy-target");
  copyText(prettyJson(which === "rule" ? r.ruleJson : r.argsJson), b);
});

function bindAuditTable(el) {
  el.addEventListener("click", (ev) => {
    const tr = ev.target.closest("tr.row");
    if (tr) openInspector(tr.getAttribute("data-id"));
  });
  el.addEventListener("keydown", (ev) => {
    if (ev.key !== "Enter" && ev.key !== " ") return;
    const tr = ev.target.closest("tr.row");
    if (!tr) return;
    ev.preventDefault();
    openInspector(tr.getAttribute("data-id"));
  });
}
bindAuditTable($("audit"));
bindAuditTable($("audit-recent"));

$("search").oninput = () => { searchText = $("search").value.trim().toLowerCase(); renderAudit(); };
$("server-filter").onchange = () => { serverFilter = $("server-filter").value; renderAudit(); };
$("decision").addEventListener("click", (ev) => {
  const b = ev.target.closest("button[data-v]");
  if (!b) return;
  decisionFilter = b.getAttribute("data-v");
  document.querySelectorAll("#decision button").forEach((x) => {
    x.setAttribute("aria-pressed", String(x === b));
  });
  refresh();
});

// ---- servers view ----
function renderServers() {
  const stats = {};
  const ensure = (s) => {
    if (!stats[s]) stats[s] = { name: s, tools: new Set(), calls: 0, allow: 0, deny: 0, ask: 0, lastTs: 0, alerts: [] };
    return stats[s];
  };
  Object.keys(catalog.servers).forEach((s) => {
    const st = ensure(s);
    catalog.servers[s].forEach((t) => st.tools.add(t));
  });
  allAuditRows.forEach((r) => {
    if (!r.server || r.server === "unknown") return;
    const st = ensure(r.server);
    st.tools.add(r.tool);
    st.calls++;
    if (r.decision === "allow") st.allow++;
    else if (r.decision === "deny") st.deny++;
    else st.ask++;
    if (r.ts > st.lastTs) st.lastTs = r.ts;
  });
  alertsList.forEach((a) => {
    const st = ensure(a.server);
    st.tools.add(a.tool);
    st.alerts.push(a);
  });

  const list = Object.values(stats).sort((a, b) => (b.alerts.length - a.alerts.length) || (b.calls - a.calls) || a.name.localeCompare(b.name));
  const totalTools = list.reduce((n, s) => n + s.tools.size, 0);
  $("servers-summary").textContent = list.length + (list.length === 1 ? " server" : " servers") + " · " + totalTools + (totalTools === 1 ? " tool" : " tools") + " from the current tool list and the log.";

  if (list.length === 0) {
    $("servers-grid").innerHTML = '<div class="card" style="grid-column:1/-1">' +
      emptyState("server", "No servers discovered yet", "Servers appear here once nodgate loads their tools or records activity.") + "</div>";
    return;
  }

  $("servers-grid").innerHTML = list.map((s) => {
    const tools = Array.from(s.tools).sort();
    const alertTools = new Set(s.alerts.map((a) => a.tool));
    const badge = s.alerts.length
      ? '<span class="pill bad">' + s.alerts.length + (s.alerts.length === 1 ? " alert" : " alerts") + "</span>"
      : '<span class="pill ok">no alerts</span>';
    return '<article class="card srv-card">' +
      '<div class="srv-head"><span class="srv-name">' + esc(s.name) + "</span>" + badge + "</div>" +
      '<div class="srv-meta"><span>' + tools.length + (tools.length === 1 ? " tool" : " tools") + "</span>" +
        "<span>" + s.calls + (s.calls === 1 ? " call" : " calls") + "</span>" +
        (s.lastTs ? "<span>" + esc(ago(s.lastTs)) + "</span>" : "") + "</div>" +
      ratioBar(s.allow, s.deny, s.ask) +
      '<div class="srv-tools">' +
        tools.slice(0, 18).map((t) => '<span class="chip' + (alertTools.has(t) ? " bad" : "") + '">' + esc(t) + "</span>").join("") +
        (tools.length > 18 ? '<span class="chip">+' + (tools.length - 18) + " more</span>" : "") +
      "</div>" +
      '<div class="srv-foot">' +
        '<button type="button" class="btn sm" data-srv-log="' + esc(s.name) + '">View activity</button>' +
        (s.alerts.length ? '<button type="button" class="btn sm danger-outline" data-srv-alert="1">Review alert</button>' : "") +
        '<button type="button" class="btn sm ghost" data-srv-rule="' + esc(s.name) + '" style="margin-left:auto">Add rule</button>' +
      "</div></article>";
  }).join("");
}

$("servers-grid").addEventListener("click", (ev) => {
  const logBtn = ev.target.closest("button[data-srv-log]");
  if (logBtn) {
    serverFilter = logBtn.getAttribute("data-srv-log");
    $("server-filter").value = serverFilter;
    showTab("activity");
    renderAudit();
    return;
  }
  if (ev.target.closest("button[data-srv-alert]")) {
    showTab("live");
    $("tool-alerts-section").scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  const ruleBtn = ev.target.closest("button[data-srv-rule]");
  if (ruleBtn) {
    const srv = ruleBtn.getAttribute("data-srv-rule");
    showTab("policy");
    const add = () => {
      if (mode !== "simple") return;
      rules.policies.push({ match: { server: srv }, action: "approve" });
      openRules.add(rules.policies.length - 1);
      justApplied = false;
      renderSimple();
      syncApply();
    };
    if (policyLoaded) add();
    else loadPolicy().then(add);
  }
});

// ---- data refresh ----
async function refresh() {
  try {
    const pending = await (await fetch("/api/pending")).json();
    renderPending(pending);
    renderToolAlerts(await (await fetch("/api/tools/alerts")).json());
    const sug = await fetch("/api/suggestions");
    renderSuggestions(sug.ok ? await sug.json() : []);
    const q = decisionFilter ? "?decision=" + encodeURIComponent(decisionFilter) : "";
    auditRows = await (await fetch("/api/audit" + q)).json();
    allAuditRows = decisionFilter ? await (await fetch("/api/audit")).json() : auditRows;
    lastSyncTs = Date.now();
    $("last-sync").textContent = "Updated just now";
    updateServerFilterOptions();
    renderTelemetry(allAuditRows, pending.length);
    renderAudit();
    if (currentTab === "servers") renderServers();
  } catch (e) { /* gateway briefly unreachable; next poll retries */ }
}

// preload catalog silently for Servers view & server filter
fetch("/api/policy").then((r) => (r.ok ? r.json() : null)).then((j) => {
  if (j && j.catalog) {
    catalog = j.catalog;
    updateServerFilterOptions();
    renderTelemetry(allAuditRows, pendingList.length);
    if (currentTab === "servers") renderServers();
  }
}).catch(() => {});

// ---- warning banner ----
function warn(msg) {
  $("banner-msg").innerHTML = esc(msg);
  $("banner").hidden = false;
}
$("banner-x").onclick = () => { $("banner").hidden = true; };

// ---- keyboard shortcuts modal & global hotkeys ----
function setKbdModal(open) { $("kbd-modal").hidden = !open; }
$("btn-shortcuts").onclick = () => setKbdModal(true);
$("kbd-close").onclick = () => setKbdModal(false);
$("kbd-modal").addEventListener("click", (ev) => {
  if (ev.target === $("kbd-modal")) setKbdModal(false);
});

function isTypingTarget(el) {
  if (!el) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
}

document.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape") {
    if (!$("kbd-modal").hidden) { setKbdModal(false); return; }
    if ($("drawer").classList.contains("open")) { closeInspector(); return; }
    document.querySelectorAll("details.menu[open]").forEach((d) => { d.open = false; });
    return;
  }
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (isTypingTarget(document.activeElement)) return;

  if (ev.key === "?") { ev.preventDefault(); setKbdModal($("kbd-modal").hidden); return; }
  if (!$("kbd-modal").hidden) return; // the shortcuts window covers the page
  if (ev.key === "1") { showTab("live"); return; }
  if (ev.key === "2") { showTab("approvals"); return; }
  if (ev.key === "3") { showTab("activity"); return; }
  if (ev.key === "4") { showTab("policy"); return; }
  if (ev.key === "5") { showTab("servers"); return; }
  if (ev.key === "/") {
    ev.preventDefault();
    showTab("activity");
    $("search").focus();
    return;
  }

  if ((currentTab === "live" || currentTab === "approvals") && pendingList.length > 0 && !$("drawer").classList.contains("open")) {
    if (ev.key === "j" || ev.key === "k") { moveSelection(ev.key === "j" ? 1 : -1); return; }
    if (ev.key === "a" || ev.key === "d") {
      if (!ev.repeat) answerSelected(ev.key === "a" ? "approve" : "deny"); // a held key answers once
      return;
    }
  }

  if (currentTab === "activity") {
    const rows = filteredAuditRows();
    if (!rows.length) return;
    if (ev.key === "j" || ev.key === "k") {
      const curIdx = rows.findIndex((r) => r.id === activeAuditId);
      const nextIdx = ev.key === "j"
        ? (curIdx < 0 ? 0 : Math.min(rows.length - 1, curIdx + 1))
        : (curIdx < 0 ? 0 : Math.max(0, curIdx - 1));
      openInspector(rows[nextIdx].id);
      return;
    }
    if (ev.key === "Enter" && !activeAuditId) {
      openInspector(rows[0].id);
    }
  }
});

// ---- policy editor: edit -> preview -> apply ----
let policyLoaded = false;
let loadedHash = null;
let loadedText = "";
let previewedText = null;
let justApplied = false;
let mode = "simple";
try { if (localStorage.getItem("nodgate-policy-mode") === "yaml") mode = "yaml"; } catch (e) { /* storage unavailable */ }
let rules = { defaults: { action: "approve" }, policies: [], limits: [], allowed_roots: [] };
let loadedRulesText = "";
let syncedRules = null;
let newRoot = "";
let pendingFocus = "";
let dragIdx = null;
const openRules = new Set();

function cleanMatch(m) {
  const o = {};
  if (m.server) o.server = m.server;
  if (m.tool) o.tool = m.tool;
  if (m.args) {
    const a = {};
    Object.keys(m.args).forEach((k) => { if (k) a[k] = m.args[k]; });
    if (Object.keys(a).length) o.args = a;
  }
  if (m.args_contain_secret !== undefined) o.args_contain_secret = m.args_contain_secret;
  if (m.result_has_injection !== undefined) o.result_has_injection = m.result_has_injection;
  return o;
}
function cleanRules(r) {
  return {
    defaults: { action: r.defaults.action },
    policies: r.policies.map((p) => ({ match: cleanMatch(p.match || {}), action: p.action })),
    limits: r.limits.map((l) => ({ match: cleanMatch(l.match || {}), max_calls_per_hour: l.max_calls_per_hour })),
    allowed_roots: r.allowed_roots.slice(),
  };
}
function curText() { return mode === "simple" ? JSON.stringify(cleanRules(rules)) : $("yaml").value; }
function payload() { return mode === "simple" ? { rules: cleanRules(rules) } : { yaml: $("yaml").value }; }

function syncApply() {
  const text = curText();
  const dirty = mode === "simple" ? text !== loadedRulesText : text !== loadedText;
  $("apply").disabled = previewedText === null || text !== previewedText;
  $("unsaved").hidden = !dirty;
  const step = justApplied && !dirty ? 3 : (previewedText !== null && text === previewedText ? 2 : 1);
  document.querySelectorAll("#steps li").forEach((li) => {
    const n = Number(li.getAttribute("data-step"));
    li.className = n < step || (step === 3 && n === 3) ? "done" : (n === step ? "current" : "");
    if (n === step) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
  });
}

function callout(kind, bodyHtml) {
  return '<div class="callout ' + kind + '">' + (kind === "ok" ? ICONS.check : ICONS.alert) +
    '<div style="flex:1;min-width:0">' + bodyHtml + "</div></div>";
}
function errBox(escapedHtml) { return callout("err", "<pre>" + escapedHtml + "</pre>"); }
function say(kind, msg) { $("pmsg").innerHTML = callout(kind, "<pre>" + esc(msg) + "</pre>"); }

function resultsPlaceholder() {
  $("presult").innerHTML = emptyState("play", "Preview your changes",
    "Replays your recorded calls against these rules and shows which decisions would change.", true);
}

// ---- simple editor: rules in order ----
const ACTIONS = [["allow", "Allow", "ok"], ["approve", "Ask me", "warn"], ["deny", "Block", "bad"]];
const DEFAULT_HELP = {
  allow: "Calls that no rule covers go through.",
  approve: "You are asked before anything that no rule covers runs.",
  deny: "Anything that no rule covers is blocked.",
};
const TEMPLATES = [
  ["secrets", "Block secrets everywhere"],
  ["allow", "Allow a tool"],
  ["ask", "Ask before a tool"],
  ["block", "Block a tool"],
];

function flag(o, k, v) {
  if (v) Object.defineProperty(o, k, { value: true, writable: true, configurable: true, enumerable: false });
  else delete o[k];
}
function setKey(o, k, v) { if (v === "" || v === undefined) delete o[k]; else o[k] = v; }
function allTools() {
  const s = {};
  Object.keys(catalog.servers).forEach((n) => catalog.servers[n].forEach((t) => { s[t] = 1; }));
  return Object.keys(s).sort();
}
function actionClass(a) { return ACTIONS.filter((x) => x[0] === a)[0][2]; }

function targetText(m0) {
  const m = { server: m0.server === "*" ? "" : m0.server, tool: m0.tool === "*" ? "" : m0.tool };
  if (m.server && m.tool) return m.server + " › " + m.tool;
  if (m.tool) return m.tool + " on any server";
  if (m.server) return "any tool on " + m.server;
  return "any tool on any server";
}
function summary(p) {
  const m = p.match;
  const cs = [];
  if (m.args_contain_secret === true) cs.push("it contains a secret");
  if (m.args_contain_secret === false) cs.push("it does not contain a secret");
  if (m.result_has_injection === true) cs.push("the tool's reply looks like a prompt injection");
  if (m.result_has_injection === false) cs.push("the tool's reply does not look like a prompt injection");
  Object.keys(m.args || {}).forEach((k) => {
    if (!k) return;
    cs.push(k + " matches " + (typeof m.args[k] === "string" ? m.args[k] : "a custom value"));
  });
  const verb = p.action === "approve" ? "Ask me before " : (p.action === "deny" ? "Block " : "Allow ");
  return verb + targetText(m) + (cs.length ? " when " + cs.join(" and ") : "") + ".";
}

function pick(id, label, val, list, other, f) {
  if (val === "*" && !other) val = "";
  const isOther = other || (val && list.indexOf(val) === -1);
  let h = '<div class="fld"><label for="' + id + '">' + label + '</label><select class="field" id="' + id + '" data-f="' + f + '-sel">' +
    '<option value=""' + (!val && !isOther ? " selected" : "") + ">Any " + label.toLowerCase() + "</option>";
  list.forEach((x) => {
    h += '<option value="' + esc(x) + '"' + (!isOther && x === val ? " selected" : "") + ">" + esc(x) + "</option>";
  });
  h += '<option value="__other__"' + (isOther ? " selected" : "") + ">Other&hellip;</option></select>";
  if (isOther) {
    h += '<input class="field" id="' + id + '-x" data-f="' + f + '" aria-label="' + label + ' name or pattern" ' +
      'placeholder="e.g. git*" value="' + esc(val || "") + '" autocomplete="off">';
  }
  return h + "</div>";
}
function pairHtml(k, i, m) {
  const tools = (m.server && catalog.servers[m.server]) || allTools();
  return '<div class="pair">' + pick(k + i + "-server", "Server", m.server, Object.keys(catalog.servers), m._os, "server") +
    pick(k + i + "-tool", "Tool", m.tool, tools, m._ot, "tool") + "</div>";
}
function tri(id, f, val, label) {
  return '<label class="chk" for="' + id + '"><input type="checkbox" id="' + id + '" data-f="' + f + '" data-st="' +
    (val === true ? "1" : (val === false ? "0" : "")) + '"' + (val === true ? " checked" : "") + "><span>" + label +
    (val === false ? ' <em class="muted">(set to not in YAML)</em>' : "") + "</span></label>";
}
function iconBtn(op, label, icon, extra) {
  return '<button type="button" class="icon-btn" data-op="' + op + '" aria-label="' + esc(label) + '" title="' + esc(label) + '"' +
    (extra || "") + ">" + ICONS[icon] + "</button>";
}
function argRows(m) {
  const a = m.args || {};
  return Object.keys(a).map((name, j) => {
    if (typeof a[name] !== "string") {
      return '<div class="argrow ro"><code>' + esc(name) + '</code><span class="muted">matches</span><code>' +
        esc(JSON.stringify(a[name])) + '</code><span class="muted">edit in YAML</span>' +
        iconBtn("delarg", "Remove condition", "x", ' data-j="' + j + '"') + "</div>";
    }
    return '<div class="argrow"><input class="field" data-f="argname" data-j="' + j + '" value="' + esc(name) +
      '" aria-label="Argument name" placeholder="argument name" autocomplete="off"><span class="muted">matches</span>' +
      '<input class="field" data-f="argval" data-j="' + j + '" value="' + esc(a[name]) +
      '" aria-label="Pattern" placeholder="pattern" autocomplete="off">' +
      iconBtn("delarg", "Remove condition", "x", ' data-j="' + j + '"') + "</div>";
  }).join("");
}

function ruleFlags(m) {
  const fs = [];
  if (m.args_contain_secret === true) fs.push('<span class="chip bad">secret</span>');
  if (m.result_has_injection === true) fs.push('<span class="chip warn">injection</span>');
  const argc = Object.keys(m.args || {}).filter(Boolean).length;
  if (argc) fs.push('<span class="chip">' + argc + " arg</span>");
  return fs.join("");
}

function ruleCard(p, i, n) {
  const m = p.match;
  const id = "p" + i;
  const isOpen = openRules.has(i);
  const opts = ACTIONS.map((a) => '<option value="' + a[0] + '"' + (p.action === a[0] ? " selected" : "") + ">" + a[1] + "</option>").join("");
  return '<div class="ladder-item">' +
    '<span class="ladder-num">' + (i + 1) + "</span>" +
    '<div class="rule-box' + (isOpen ? " is-open" : "") + '" data-k="p" data-i="' + i + '">' +
      '<div class="rule-row" data-op="toggle">' +
        '<span class="drag-handle" draggable="true" title="Drag to reorder">' + ICONS.grip + "</span>" +
        '<select class="pillsel ' + actionClass(p.action) + '" id="' + id + '-action" data-f="action" aria-label="Rule ' + (i + 1) + ' action">' + opts + "</select>" +
        '<span class="rule-sum" title="' + esc(summary(p)) + '">' + esc(summary(p)) + "</span>" +
        '<span class="rule-flags">' + ruleFlags(m) + "</span>" +
        '<span class="rule-tools">' +
          iconBtn("up", "Move rule " + (i + 1) + " up", "up", ' id="' + id + '-up"' + (i === 0 ? " disabled" : "")) +
          iconBtn("down", "Move rule " + (i + 1) + " down", "down", ' id="' + id + '-down"' + (i === n - 1 ? " disabled" : "")) +
          iconBtn("dup", "Duplicate rule " + (i + 1), "copy", ' id="' + id + '-dup"') +
          iconBtn("del", "Delete rule " + (i + 1), "trash", ' id="' + id + '-del"') +
        "</span>" +
        iconBtn("toggle", (isOpen ? "Close rule " : "Edit rule ") + (i + 1), isOpen ? "chevDown" : "chevRight",
          ' id="' + id + '-toggle" aria-expanded="' + isOpen + '"') +
      "</div>" +
      (isOpen
        ? '<div class="rule-editor">' +
            pairHtml("p", i, m) +
            '<div class="conds">' +
              tri(id + "-secret", "secret", m.args_contain_secret, "Only if it contains a secret or a file path outside your allowed folders") +
              tri(id + "-inj", "inj", m.result_has_injection, "Only if the tool's reply looks like a prompt injection") +
            "</div>" +
            '<details class="more" data-key="' + id + '"' + (Object.keys(m.args || {}).length ? " open" : "") + "><summary>More conditions</summary>" +
              argRows(m) +
              '<div class="hintline">e.g. path matches ~/projects/**</div>' +
              '<button type="button" class="btn sm ghost" data-op="addarg" id="' + id + '-addarg">+ Add condition</button>' +
            "</details>" +
          "</div>"
        : "") +
    "</div></div>";
}

function defaultsHtml() {
  const d = rules.defaults.action;
  return '<section class="sgroup"><div class="sgroup-head"><h3>When no rule matches</h3>' +
    '<div class="seg" role="group" aria-label="When no rule matches">' +
    ACTIONS.map((a) => '<button type="button" data-op="default" data-v="' + a[0] + '" aria-pressed="' + (d === a[0]) + '">' + a[1] + "</button>").join("") +
    '</div></div><p class="help">' + esc(DEFAULT_HELP[d]) + "</p></section>";
}
function rulesHtml() {
  const n = rules.policies.length;
  return '<section class="sgroup">' +
    '<div class="sgroup-head"><h3>Your rules, in order <span class="count">(' + n + ")</span></h3>" +
    '<div class="toolbar"><button type="button" class="btn sm" data-op="addrule" id="addrule">+ Add rule</button>' +
    '<details class="menu"><summary class="btn sm">Add from template</summary><div class="menu-list">' +
    TEMPLATES.map((t) => '<button type="button" class="btn ghost" data-op="tmpl" data-v="' + t[0] + '">' + t[1] + "</button>").join("") +
    "</div></details></div></div>" +
    '<p class="help">Checked top to bottom; the first rule that matches decides. Block rules about secrets always win. Drag the handle or use the arrows to reorder.</p>' +
    (n ? '<div class="ladder">' + rules.policies.map((p, i) => ruleCard(p, i, n)).join("") + "</div>"
       : '<div class="card">' + emptyState("inbox", "No rules yet", "Add a rule to allow, ask about or block specific tools.", true) + "</div>") +
    "</section>";
}
function rootsHtml() {
  return '<section class="sgroup"><h3>Allowed folders</h3>' +
    '<p class="help">Requests pointing to absolute paths outside these folders are treated like secrets.</p>' +
    (rules.allowed_roots.length
      ? '<ul class="roots">' + rules.allowed_roots.map((r, i) =>
        "<li><code>" + esc(r) + "</code>" + iconBtn("delroot", "Remove folder " + r, "x", ' data-i="' + i + '"') + "</li>").join("") + "</ul>"
      : "") +
    '<div class="addrow"><label class="sr-only" for="newroot">Folder path</label>' +
    '<input class="field" id="newroot" placeholder="e.g. ~/projects" value="' + esc(newRoot) + '" autocomplete="off">' +
    '<button type="button" class="btn" data-op="addroot">Add</button></div></section>';
}
function limitsHtml() {
  return '<section class="sgroup"><div class="sgroup-head"><h3>Rate limits</h3>' +
    '<button type="button" class="btn sm" data-op="addlimit">+ Add limit</button></div>' +
    '<p class="help">Calls beyond this cap are blocked before anyone is asked.</p>' +
    rules.limits.map((l, i) =>
      '<div class="limit-card" data-k="l" data-i="' + i + '">' + pairHtml("l", i, l.match) +
      '<div class="limit-line"><label for="l' + i + '-max">At most</label>' +
      '<input class="field num" type="number" min="1" step="1" id="l' + i + '-max" data-f="max" value="' +
      esc(l.max_calls_per_hour === undefined ? "" : l.max_calls_per_hour) + '"><span>calls per hour</span><span style="flex:1"></span>' +
      iconBtn("dellimit", "Remove limit " + (i + 1), "x") + "</div></div>").join("") +
    "</section>";
}

function renderSimple() {
  const root = $("simple");
  const active = pendingFocus || (document.activeElement && root.contains(document.activeElement) ? document.activeElement.id : "");
  pendingFocus = "";
  const openMore = {};
  root.querySelectorAll("details.more").forEach((d) => { openMore[d.getAttribute("data-key")] = d.open; });
  const top = root.scrollTop;
  root.innerHTML = defaultsHtml() + rulesHtml() + rootsHtml() + limitsHtml();
  root.querySelectorAll('input[data-st="0"]').forEach((e) => { e.indeterminate = true; });
  root.querySelectorAll("details.more").forEach((d) => { if (openMore[d.getAttribute("data-key")]) d.open = true; });
  root.scrollTop = top;
  if (active) {
    const el = $(active);
    if (el && !el.disabled) el.focus();
  }
}
function touched() { justApplied = false; renderSimple(); syncApply(); }
function matchOf(k, i) { return k === "p" ? rules.policies[i].match : rules.limits[i].match; }

function moveRule(from, to) {
  const ps = rules.policies;
  if (from === to || from < 0 || to < 0 || from >= ps.length || to >= ps.length) return;
  const item = ps.splice(from, 1)[0];
  ps.splice(to, 0, item);
  const nextOpen = new Set();
  openRules.forEach((idx) => {
    if (idx === from) nextOpen.add(to);
    else if (from < to && idx > from && idx <= to) nextOpen.add(idx - 1);
    else if (from > to && idx >= to && idx < from) nextOpen.add(idx + 1);
    else nextOpen.add(idx);
  });
  openRules.clear();
  nextOpen.forEach((idx) => openRules.add(idx));
  touched();
}

// drag-and-drop reorder; only the handle drags, so text in a rule can still be selected
$("simple").addEventListener("dragstart", (ev) => {
  const handle = ev.target.closest && ev.target.closest(".drag-handle");
  const box = handle && handle.closest(".rule-box[data-k='p']");
  if (!box) return;
  dragIdx = Number(box.getAttribute("data-i"));
  box.classList.add("dragging");
  ev.dataTransfer.effectAllowed = "move";
  try { ev.dataTransfer.setDragImage(box, 12, 20); ev.dataTransfer.setData("text/plain", String(dragIdx)); } catch (e) { /* noop */ }
});
$("simple").addEventListener("dragover", (ev) => {
  if (dragIdx === null) return;
  const box = ev.target.closest(".rule-box[data-k='p']");
  if (!box) return;
  ev.preventDefault();
  document.querySelectorAll(".rule-box.drag-over").forEach((el) => el.classList.remove("drag-over"));
  if (Number(box.getAttribute("data-i")) !== dragIdx) box.classList.add("drag-over");
});
$("simple").addEventListener("drop", (ev) => {
  if (dragIdx === null) return;
  const box = ev.target.closest(".rule-box[data-k='p']");
  const from = dragIdx;
  dragIdx = null;
  document.querySelectorAll(".rule-box.drag-over, .rule-box.dragging").forEach((el) => {
    el.classList.remove("drag-over");
    el.classList.remove("dragging");
  });
  if (!box) return;
  ev.preventDefault();
  moveRule(from, Number(box.getAttribute("data-i")));
});
$("simple").addEventListener("dragend", () => {
  dragIdx = null;
  document.querySelectorAll(".rule-box.drag-over, .rule-box.dragging").forEach((el) => {
    el.classList.remove("drag-over");
    el.classList.remove("dragging");
  });
});

$("simple").addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-op]");
  if (!b) return;
  const op = b.getAttribute("data-op");
  const c = b.closest("[data-k]");
  const k = c ? c.getAttribute("data-k") : "";
  const i = c ? Number(c.getAttribute("data-i")) : -1;
  const ps = rules.policies;
  if (op === "toggle") {
    if (b.tagName !== "BUTTON" && ev.target.closest("select, button, .drag-handle")) return;
    if (openRules.has(i)) openRules.delete(i); else openRules.add(i);
    renderSimple();
    return;
  }
  if (op === "default") rules.defaults.action = b.getAttribute("data-v");
  else if (op === "up" || op === "down") {
    const j = op === "up" ? i - 1 : i + 1;
    if (j < 0 || j >= ps.length) return;
    const more = op === "up" ? j > 0 : j < ps.length - 1;
    pendingFocus = "p" + j + "-" + (more ? op : (op === "up" ? "down" : "up"));
    moveRule(i, j);
    return;
  } else if (op === "dup") {
    ps.splice(i + 1, 0, JSON.parse(JSON.stringify(ps[i])));
    openRules.add(i + 1);
    pendingFocus = "p" + (i + 1) + "-dup";
  } else if (op === "del") {
    ps.splice(i, 1);
    const nextOpen = new Set();
    openRules.forEach((idx) => {
      if (idx < i) nextOpen.add(idx);
      else if (idx > i) nextOpen.add(idx - 1);
    });
    openRules.clear();
    nextOpen.forEach((idx) => openRules.add(idx));
  } else if (op === "addrule") {
    ps.push({ match: {}, action: "approve" });
    openRules.add(ps.length - 1);
    pendingFocus = "p" + (ps.length - 1) + "-server";
  } else if (op === "tmpl") {
    const t = b.getAttribute("data-v");
    if (t === "secrets") {
      ps.unshift({ match: { args_contain_secret: true }, action: "deny" });
      openRules.add(0);
      pendingFocus = "p0-action";
    } else {
      ps.push({ match: {}, action: t === "allow" ? "allow" : (t === "ask" ? "approve" : "deny") });
      openRules.add(ps.length - 1);
      pendingFocus = "p" + (ps.length - 1) + "-server";
    }
    document.querySelectorAll("details.menu[open]").forEach((d) => { d.open = false; });
  } else if (op === "addarg") {
    const m = matchOf(k, i);
    const a = m.args || {};
    if (!("" in a)) a[""] = "";
    m.args = a;
    c.querySelector("details.more").open = true;
    renderSimple();
    const rows = $("simple").querySelectorAll('[data-k="p"][data-i="' + i + '"] input[data-f="argname"]');
    for (let x = 0; x < rows.length; x++) if (rows[x].value === "") rows[x].focus();
    justApplied = false;
    syncApply();
    return;
  } else if (op === "delarg") {
    const m = matchOf(k, i);
    delete m.args[Object.keys(m.args)[Number(b.getAttribute("data-j"))]];
  } else if (op === "addroot") {
    const v = $("newroot").value.trim();
    if (!v) return;
    if (rules.allowed_roots.indexOf(v) === -1) rules.allowed_roots.push(v);
    newRoot = "";
    pendingFocus = "newroot";
  } else if (op === "delroot") rules.allowed_roots.splice(Number(b.getAttribute("data-i")), 1);
  else if (op === "addlimit") {
    rules.limits.push({ match: {}, max_calls_per_hour: 100 });
    pendingFocus = "l" + (rules.limits.length - 1) + "-server";
  } else if (op === "dellimit") rules.limits.splice(i, 1);
  else return;
  touched();
});

$("simple").addEventListener("input", (ev) => {
  const e = ev.target;
  if (e.id === "newroot") { newRoot = e.value; return; }
  const f = e.getAttribute("data-f");
  const c = e.closest("[data-k]");
  if (!f || !c) return;
  const k = c.getAttribute("data-k");
  const i = Number(c.getAttribute("data-i"));
  const m = matchOf(k, i);
  if (f === "server" || f === "tool") setKey(m, f, e.value.trim());
  else if (f === "max") {
    if (e.value === "") delete rules.limits[i].max_calls_per_hour;
    else rules.limits[i].max_calls_per_hour = Number(e.value);
  } else if (f === "argname") {
    const a = m.args;
    const keys = Object.keys(a);
    const j = Number(e.getAttribute("data-j"));
    if (e.value !== keys[j] && keys.indexOf(e.value) !== -1) { e.setAttribute("aria-invalid", "true"); return; }
    e.removeAttribute("aria-invalid");
    const o = {};
    keys.forEach((kk, x) => { o[x === j ? e.value : kk] = a[kk]; });
    m.args = o;
  } else if (f === "argval") {
    const keys = Object.keys(m.args);
    m.args[keys[Number(e.getAttribute("data-j"))]] = e.value;
  } else return;
  if (k === "p") {
    const sum = c.querySelector(".rule-sum");
    if (sum) sum.textContent = summary(rules.policies[i]);
  }
  justApplied = false;
  syncApply();
});

$("simple").addEventListener("change", (ev) => {
  const e = ev.target;
  const f = e.getAttribute("data-f");
  const c = e.closest("[data-k]");
  if (!f || !c) return;
  const k = c.getAttribute("data-k");
  const i = Number(c.getAttribute("data-i"));
  const m = matchOf(k, i);
  if (f === "action") rules.policies[i].action = e.value;
  else if (f === "secret") setKey(m, "args_contain_secret", e.checked ? true : undefined);
  else if (f === "inj") setKey(m, "result_has_injection", e.checked ? true : undefined);
  else if (f === "server-sel") {
    if (e.value === "__other__") { delete m.server; flag(m, "_os", true); pendingFocus = e.id + "-x"; }
    else {
      flag(m, "_os", false);
      setKey(m, "server", e.value);
      if (e.value && m.tool && !m._ot && allTools().indexOf(m.tool) !== -1 && (catalog.servers[e.value] || []).indexOf(m.tool) === -1) delete m.tool;
    }
  } else if (f === "tool-sel") {
    if (e.value === "__other__") { delete m.tool; flag(m, "_ot", true); pendingFocus = e.id + "-x"; }
    else { flag(m, "_ot", false); setKey(m, "tool", e.value); }
  } else return;
  touched();
});

$("simple").addEventListener("keydown", (ev) => {
  if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); $("preview").click(); return; }
  if (ev.key === "Enter" && ev.target.id === "newroot") {
    ev.preventDefault();
    const b = $("simple").querySelector('[data-op="addroot"]');
    if (b) b.click();
  }
});

function paintMode() {
  $("simple").hidden = mode !== "simple";
  $("yaml").hidden = mode !== "yaml";
  $("fname").hidden = mode === "simple";
  document.querySelectorAll("#mode button").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.getAttribute("data-v") === mode));
  });
  if (mode === "simple") renderSimple();
}

async function setMode(next) {
  if (next === mode) return;
  try {
    if (next === "yaml") {
      if (curText() !== syncedRules) $("yaml").value = (await pcall("/api/policy/render", { rules: cleanRules(rules) })).yaml;
    } else {
      rules = (await pcall("/api/policy/parse", { yaml: $("yaml").value })).rules;
      syncedRules = JSON.stringify(cleanRules(rules));
    }
  } catch (e) {
    $("pmsg").innerHTML = errBox(esc(e.message));
    return;
  }
  $("pmsg").innerHTML = "";
  mode = next;
  try { localStorage.setItem("nodgate-policy-mode", mode); } catch (e) { /* storage unavailable */ }
  previewedText = null;
  resultsPlaceholder();
  paintMode();
  syncApply();
}
$("mode").addEventListener("click", (ev) => {
  const b = ev.target.closest("button[data-v]");
  if (b) setMode(b.getAttribute("data-v"));
});

async function loadPolicy() {
  resultsPlaceholder();
  previewedText = null;
  justApplied = false;
  try {
    const r = await fetch("/api/policy");
    if (!r.ok) throw new Error(r.status === 404 ? "Policy editing is not available (no config file)." : "HTTP " + r.status);
    const j = await r.json();
    $("yaml").value = j.yaml;
    loadedText = j.yaml;
    loadedHash = j.hash;
    catalog = j.catalog || { servers: {} };
    policyLoaded = true;
    $("pmsg").innerHTML = "";
    if (j.rules) {
      rules = j.rules;
      loadedRulesText = JSON.stringify(cleanRules(rules));
      syncedRules = loadedRulesText;
    } else {
      loadedRulesText = "";
      syncedRules = null;
      mode = "yaml";
      $("pmsg").innerHTML = errBox(esc("This file has errors, so only the YAML editor is available. Fix them there, then switch back to Simple."));
    }
  } catch (e) {
    $("pmsg").innerHTML = errBox(esc(e.message));
  }
  paintMode();
  syncApply();
}

async function pcall(path, body) {
  const r = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  let j = null;
  try { j = await r.json(); } catch (e) { /* non-JSON error body */ }
  if (!r.ok || !j || !j.ok) throw new Error((j && j.error) || "HTTP " + r.status);
  return j;
}

function verdict(d) {
  const a = ACTIONS.filter((x) => x[0] === d)[0];
  return '<span class="pill ' + decClass(d) + '">' + esc(a ? a[1] : d) + "</span>";
}
function changeRow(g) {
  const c = g.c;
  const why = c.ruleIndex == null
    ? (c.reason === "default action" ? "No rule matches, so the default applies" : c.reason)
    : (mode === "simple" ? "Rule " + (c.ruleIndex + 1) : "rule #" + c.ruleIndex) + " decides";
  return '<li><div class="line">' +
    '<span class="mono">' + esc(c.server) + " / " + esc(c.tool) + "</span>" +
    verdict(c.from) + '<span class="arrow">&rarr;</span>' + verdict(c.to) +
    '<span class="rule">' + (g.n > 1 ? esc(g.n) + " calls" : "1 call") + "</span></div>" +
    '<div class="why">' + esc(why) + "</div></li>";
}
function groupChanges(changes) {
  const by = new Map();
  changes.forEach((c) => {
    const k = [c.server, c.tool, c.from, c.to, c.ruleIndex, c.reason].join("|");
    const g = by.get(k);
    if (g) g.n++; else by.set(k, { c: c, n: 1 });
  });
  return Array.from(by.values());
}

function simTile(label, value, cls) {
  return '<div class="sim-tile' + (cls ? " " + cls : "") + '"><span class="k">' + esc(label) + '</span><span class="v">' + esc(value) + "</span></div>";
}

function renderResult(s) {
  const sum = s.unchanged + s.nowAllowed + s.nowDenied + s.nowPrompt;
  const deltaBar = sum > 0
    ? '<div class="ratio-bar" style="height:6px">' +
        (s.unchanged ? '<div class="seg-info" style="width:' + ((s.unchanged / sum) * 100).toFixed(1) + '%"></div>' : "") +
        (s.nowAllowed ? '<div class="seg-ok" style="width:' + ((s.nowAllowed / sum) * 100).toFixed(1) + '%"></div>' : "") +
        (s.nowDenied ? '<div class="seg-bad" style="width:' + ((s.nowDenied / sum) * 100).toFixed(1) + '%"></div>' : "") +
        (s.nowPrompt ? '<div class="seg-warn" style="width:' + ((s.nowPrompt / sum) * 100).toFixed(1) + '%"></div>' : "") +
      "</div>"
    : "";
  let html = '<h3>What would have changed</h3><p class="help">Your last recorded calls, replayed against these rules.</p>' +
    '<div class="sim-stats">' +
      simTile("Unchanged", s.unchanged, "") +
      simTile("Now allowed", s.nowAllowed, "ok") +
      simTile("Now blocked", s.nowDenied, "bad") +
      simTile("Now asks you", s.nowPrompt, "warn") +
    "</div>" + deltaBar;
  const notes = [];
  if (s.skipped > 0) notes.push("<div>" + esc(s.skipped) + " calls skipped (not enough detail recorded)</div>");
  if (s.approximate > 0) notes.push("<div>" + esc(s.approximate) + " calls estimated (secrets were hidden in the log)</div>");
  if (notes.length) html += '<div class="sim-notes">' + notes.join("") + "</div>";
  html += s.changes.length === 0
    ? callout("ok", "No past calls would change. Safe to apply.")
    : '<ul class="changes">' + groupChanges(s.changes).map(changeRow).join("") + "</ul>";
  $("presult").innerHTML = html;
}

$("yaml").oninput = () => { justApplied = false; syncApply(); };
$("reload").onclick = loadPolicy;

let tabEscapes = false;
$("yaml").addEventListener("keydown", (ev) => {
  if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); $("preview").click(); return; }
  if (ev.key === "Escape") { tabEscapes = true; return; }
  if (ev.key === "Tab" && !ev.shiftKey && !tabEscapes) {
    ev.preventDefault();
    const ta = $("yaml");
    ta.setRangeText("  ", ta.selectionStart, ta.selectionEnd, "end");
    ta.dispatchEvent(new Event("input"));
  }
});
$("yaml").addEventListener("blur", () => { tabEscapes = false; });

$("preview").onclick = async () => {
  const text = curText();
  $("pmsg").innerHTML = "";
  try {
    const j = await pcall("/api/policy/preview", payload());
    renderResult(j.result);
    if (window.matchMedia("(max-width: 1060px)").matches) $("presult").scrollIntoView({ behavior: "smooth", block: "start" });
    previewedText = text;
  } catch (e) {
    resultsPlaceholder();
    previewedText = null;
    $("pmsg").innerHTML = errBox(esc(e.message));
  }
  syncApply();
};

$("apply").onclick = async () => {
  const text = curText();
  if (text !== previewedText) return;
  try {
    const j = await pcall("/api/policy/apply", Object.assign(payload(), { hash: loadedHash }));
    loadedHash = j.hash;
    loadedText = j.yaml;
    $("yaml").value = j.yaml;
    if (mode === "simple") {
      loadedRulesText = text;
      syncedRules = text;
    } else {
      syncedRules = null;
      try {
        loadedRulesText = JSON.stringify(cleanRules((await pcall("/api/policy/parse", { yaml: j.yaml })).rules));
      } catch (e) { loadedRulesText = ""; }
    }
    previewedText = null;
    justApplied = true;
    say("ok", "Applied — nodgate is using these rules now.");
    toast("Applied — nodgate is using these rules now.");
  } catch (e) {
    $("pmsg").innerHTML = errBox(esc(e.message));
  }
  syncApply();
};

// ---- live SSE connection ----
function setConn(on) {
  $("conn").className = "conn" + (on ? " on" : "");
  $("conn-txt").textContent = on ? "Live" : "Reconnecting…";
}
const es = new EventSource("/api/events");
es.onopen = () => setConn(true);
es.onerror = () => setConn(false);
es.addEventListener("warning", (ev) => {
  let msg = "nodgate warning";
  try { msg = JSON.parse(ev.data).message; } catch (e) { /* keep default */ }
  warn(msg);
});
es.addEventListener("pending", refresh);
es.addEventListener("resolved", refresh);
setInterval(refresh, 5000);
resultsPlaceholder();
syncApply();
refresh();
</script>
</body>
</html>
`;

window.__ModuleLoader__.load({id:"dsh-mermaid-studio",factory:(require)=>{var module={exports:{}};var exports=module.exports;
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client.jsx
var client_exports = {};
__export(client_exports, {
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(client_exports);
var import_react = __toESM(require("react"), 1);
var import_react_dom = require("react-dom");

// src/mermaid-core.mjs
var DIAGRAM_TEMPLATES = Object.freeze([
  {
    id: "rag-pipeline",
    name: "RAG Pipeline",
    code: 'flowchart LR\n  Q["User Query"] --> E["Embedder"]\n  E --> V["Vector + FTS5"]\n  V --> R["Reranker"]\n  R --> L["LLM Synthesis"]\n  L --> A["Cited Answer"]'
  },
  {
    id: "multi-agent",
    name: "Multi-Agent Hub",
    code: 'flowchart TD\n  U["User Goal"] --> O["Orchestrator"]\n  O --> W1["Research Worker"]\n  O --> W2["Coding Worker"]\n  O --> W3["Test Verifier"]\n  W1 --> M["Shared Memory"]\n  W2 --> M\n  W3 --> M'
  },
  {
    id: "auth-seq",
    name: "OAuth Sequence",
    code: "sequenceDiagram\n  Client->>AuthServer: Request Auth Code\n  AuthServer-->>Client: Redirect with Code\n  Client->>TokenAPI: Exchange Code + PKCE\n  TokenAPI-->>Client: Access + Refresh Token"
  },
  {
    id: "cicd",
    name: "CI/CD Pipeline",
    code: 'flowchart LR\n  Commit["Git Push"] --> Lint["Lint & Typecheck"]\n  Lint --> Test["Unit + E2E Tests"]\n  Test --> Pack["Build & Pack"]\n  Pack --> Release["GitHub Release"]'
  },
  {
    id: "state-machine",
    name: "Agent Lifecycle",
    code: "stateDiagram-v2\n  [*] --> Idle\n  Idle --> Thinking\n  Thinking --> ToolExec\n  ToolExec --> Replying\n  Replying --> Idle"
  },
  {
    id: "er-schema",
    name: "Memory ER Schema",
    code: "erDiagram\n  ENTITY ||--o{ OBSERVATION : has\n  ENTITY ||--o{ RELATION : links"
  }
]);
var VALID_HEADERS = /^(?:flowchart\s+(?:TD|TB|BT|RL|LR)|graph\s+(?:TD|TB|BT|RL|LR)|sequenceDiagram|stateDiagram(?:-v2)?|classDiagram|erDiagram|xychart-beta)\b/;
function lintMermaid(source) {
  const raw = String(source || "").trim();
  const lines = raw.split(/\r?\n/);
  const errors = [];
  const warnings = [];
  const nonEmpty = lines.map((l, idx) => ({ text: l.trim(), line: idx + 1 })).filter((x) => x.text && !x.text.startsWith("%%"));
  if (!nonEmpty.length) {
    return { ok: false, diagramType: null, errors: [{ line: 1, message: "Diagram source is empty." }], warnings };
  }
  const header = nonEmpty[0].text;
  if (!VALID_HEADERS.test(header)) {
    errors.push({ line: nonEmpty[0].line, message: `Unsupported or invalid Mermaid header: "${header}"` });
  }
  let subgraphDepth = 0;
  for (const { text, line } of nonEmpty.slice(1)) {
    if (/^subgraph\b/.test(text)) subgraphDepth += 1;
    if (text === "end") subgraphDepth -= 1;
    if (/<[a-z][^>]*>/i.test(text)) {
      warnings.push({ line, message: "HTML tag found in label; avoid raw HTML tags for cross-renderer portability." });
    }
    if (/\w+\[[^"\]]*\([^)]*\)[^\]]*\]/.test(text)) {
      warnings.push({ line, message: 'Unquoted parentheses inside [...] node label; wrap label in quotes e.g. id["Label (Info)"].' });
    }
  }
  if (subgraphDepth !== 0) {
    errors.push({ line: nonEmpty.at(-1).line, message: `Unbalanced subgraph/end blocks (balance=${subgraphDepth}).` });
  }
  const diagramType = header.split(/\s+/)[0];
  return { ok: errors.length === 0, diagramType, errors, warnings };
}
function escXml(s) {
  return String(s || "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}
function parseNodeToken(tok) {
  const clean = tok.trim();
  const m = /^([A-Za-z0-9_-]+)\s*(?:\["([^"]+)"\]|\[([^\]]+)\]|\("([^"]+)"\)|\(([^)]+)\)|\{([^}]+)\})?$/.exec(clean);
  if (!m) return { id: clean.replace(/[^A-Za-z0-9_-]/g, "_") || "node", label: clean };
  return { id: m[1], label: m[2] ?? m[3] ?? m[4] ?? m[5] ?? m[6] ?? m[1] };
}
function renderOfflineSvg(source) {
  const lint = lintMermaid(source);
  const lines = String(source || "").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("%%"));
  const header = lines[0] || "";
  if (header.startsWith("sequenceDiagram")) {
    const actors = [];
    const addActor = (a) => {
      if (a && !actors.includes(a)) actors.push(a);
    };
    const msgs = [];
    for (const ln of lines.slice(1)) {
      const m = /^([A-Za-z0-9_.-]+)\s*(-->>|->>|-->|->)\s*([A-Za-z0-9_.-]+)\s*:\s*(.+)$/.exec(ln);
      if (m) {
        addActor(m[1]);
        addActor(m[3]);
        msgs.push({ from: m[1], arrow: m[2], to: m[3], text: m[4].trim() });
      }
    }
    const colW = 150;
    const width = Math.max(360, actors.length * colW + 40);
    const height = Math.max(180, 90 + msgs.length * 44);
    const parts2 = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" height="${height}">`,
      '<defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="#60a5fa"/></marker></defs>',
      `<rect width="${width}" height="${height}" rx="10" fill="#0d1424"/>`
    ];
    actors.forEach((a, i) => {
      const x = 20 + i * colW + colW / 2;
      parts2.push(`<rect x="${x - 54}" y="14" width="108" height="30" rx="6" fill="#18243b" stroke="#60a5fa88"/>`);
      parts2.push(`<text x="${x}" y="33" text-anchor="middle" fill="#e6edf8" font-size="11" font-family="system-ui,sans-serif">${escXml(a)}</text>`);
      parts2.push(`<line x1="${x}" y1="44" x2="${x}" y2="${height - 16}" stroke="#334155" stroke-dasharray="4 4"/>`);
    });
    msgs.forEach((msg, idx) => {
      const x1 = 20 + actors.indexOf(msg.from) * colW + colW / 2;
      const x2 = 20 + actors.indexOf(msg.to) * colW + colW / 2;
      const y = 76 + idx * 42;
      const dashed = msg.arrow.startsWith("--") ? ' stroke-dasharray="5 3"' : "";
      parts2.push(`<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="#60a5fa" stroke-width="1.6"${dashed} marker-end="url(#arr)"/>`);
      parts2.push(`<text x="${(x1 + x2) / 2}" y="${y - 6}" text-anchor="middle" fill="#cbd5e1" font-size="10" font-family="system-ui,sans-serif">${escXml(msg.text.slice(0, 38))}</text>`);
    });
    parts2.push("</svg>");
    return { ok: lint.ok, svg: parts2.join("") };
  }
  const horizontal = /\b(LR|RL)\b/.test(header);
  const nodes = /* @__PURE__ */ new Map();
  const edges = [];
  for (const ln of lines.slice(1)) {
    const m = /^(.+?)\s*(?:-->|---|-\.->|==>)\s*(?:\|([^|]+)\|\s*)?(.+)$/.exec(ln);
    if (m) {
      const a = parseNodeToken(m[1]);
      const b = parseNodeToken(m[3]);
      if (!nodes.has(a.id)) nodes.set(a.id, a);
      else if (a.label !== a.id) nodes.get(a.id).label = a.label;
      if (!nodes.has(b.id)) nodes.set(b.id, b);
      else if (b.label !== b.id) nodes.get(b.id).label = b.label;
      edges.push({ from: a.id, to: b.id, label: (m[2] || "").trim() });
    }
  }
  const nodeList = [...nodes.values()];
  if (!nodeList.length) {
    return {
      ok: lint.ok,
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 80" width="100%" height="80"><rect width="360" height="80" rx="8" fill="#0d1424"/><text x="180" y="44" text-anchor="middle" fill="#93a6c8" font-size="12" font-family="system-ui">Add edges (e.g. A["Start"] --> B["End"]) for live offline SVG preview</text></svg>'
    };
  }
  const indeg = new Map(nodeList.map((n) => [n.id, 0]));
  for (const e of edges) indeg.set(e.to, (indeg.get(e.to) || 0) + 1);
  const level = /* @__PURE__ */ new Map();
  const queue = nodeList.filter((n) => (indeg.get(n.id) || 0) === 0).map((n) => n.id);
  if (!queue.length) queue.push(nodeList[0].id);
  for (const id of queue) level.set(id, 0);
  while (queue.length) {
    const cur = queue.shift();
    const curLv = level.get(cur) || 0;
    for (const e of edges) {
      if (e.from === cur && !level.has(e.to)) {
        level.set(e.to, curLv + 1);
        queue.push(e.to);
      }
    }
  }
  for (const n of nodeList) if (!level.has(n.id)) level.set(n.id, 0);
  const byLv = /* @__PURE__ */ new Map();
  for (const n of nodeList) {
    const lv = level.get(n.id);
    if (!byLv.has(lv)) byLv.set(lv, []);
    byLv.get(lv).push(n);
  }
  const boxW = 128;
  const boxH = 38;
  const gapX = horizontal ? 168 : 152;
  const gapY = horizontal ? 66 : 78;
  const coords = /* @__PURE__ */ new Map();
  let maxX = 200;
  let maxY = 120;
  for (const [lv, group] of [...byLv.entries()].sort((a, b) => a[0] - b[0])) {
    group.forEach((n, idx) => {
      const x = horizontal ? 24 + lv * gapX : 24 + idx * gapX;
      const y = horizontal ? 24 + idx * gapY : 24 + lv * gapY;
      coords.set(n.id, { x, y, cx: x + boxW / 2, cy: y + boxH / 2 });
      maxX = Math.max(maxX, x + boxW + 24);
      maxY = Math.max(maxY, y + boxH + 24);
    });
  }
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${maxX} ${maxY}" width="100%" height="${Math.min(360, maxY)}">`,
    '<defs><marker id="farr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="#60a5fa"/></marker></defs>',
    `<rect width="${maxX}" height="${maxY}" rx="10" fill="#0d1424"/>`
  ];
  for (const e of edges) {
    const p1 = coords.get(e.from);
    const p2 = coords.get(e.to);
    if (!p1 || !p2) continue;
    const x1 = horizontal ? p1.x + boxW : p1.cx;
    const y1 = horizontal ? p1.cy : p1.y + boxH;
    const x2 = horizontal ? p2.x : p2.cx;
    const y2 = horizontal ? p2.cy : p2.y;
    parts.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#60a5fa" stroke-width="1.6" marker-end="url(#farr)"/>`);
  }
  for (const n of nodeList) {
    const c = coords.get(n.id);
    parts.push(`<rect x="${c.x}" y="${c.y}" width="${boxW}" height="${boxH}" rx="8" fill="#162238" stroke="#60a5fa88"/>`);
    parts.push(`<text x="${c.cx}" y="${c.cy + 4}" text-anchor="middle" fill="#e6edf8" font-size="11" font-family="system-ui,sans-serif">${escXml(n.label.slice(0, 18))}</text>`);
  }
  parts.push("</svg>");
  return { ok: lint.ok, svg: parts.join("") };
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-mermaid-studio";
var TAB_KIND = "mermaid-studio";
var inject = ["slots"];
function makeStore() {
  let open = false;
  const ls = /* @__PURE__ */ new Set();
  return {
    getSnapshot: () => open,
    subscribe: (fn) => {
      ls.add(fn);
      return () => ls.delete(fn);
    },
    toggle: () => {
      open = !open;
      ls.forEach((fn) => fn());
    },
    close: () => {
      open = false;
      ls.forEach((fn) => fn());
    }
  };
}
function DiagramIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "3", y: "3", width: "7", height: "5", rx: "1" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "14", y: "16", width: "7", height: "5", rx: "1" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M10 5.5h4a2 2 0 0 1 2 2V16" })
  ] });
}
function MermaidPanel({ onClose }) {
  const [code, setCode] = (0, import_react.useState)(DIAGRAM_TEMPLATES[0].code);
  const [notice, setNotice] = (0, import_react.useState)("");
  const lint = lintMermaid(code);
  const { svg } = renderOfflineSvg(code);
  const copyFence = async () => {
    try {
      await navigator.clipboard.writeText(`\`\`\`mermaid
${code}
\`\`\``);
      setNotice("Copied fenced Mermaid Markdown.");
    } catch {
    }
  };
  const copySvg = async () => {
    try {
      await navigator.clipboard.writeText(svg);
      setNotice("Copied standalone SVG.");
    } catch {
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ms-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ms-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Mermaid Studio (Offline)" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ms-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: copyFence, children: "Copy MD" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: copySvg, children: "Copy SVG" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ms-chips", children: DIAGRAM_TEMPLATES.map((t) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: () => setCode(t.code), children: t.name }, t.id)) }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { className: "ms-editor", rows: 7, value: code, onChange: (e) => setCode(e.target.value) }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: `ms-status ${lint.ok ? "ok" : "bad"}`, children: [
      lint.ok ? `VALID (${lint.diagramType})` : `${lint.errors.length} error(s)`,
      lint.warnings.length ? ` \xB7 ${lint.warnings.length} warning(s)` : ""
    ] }),
    [...lint.errors, ...lint.warnings].map((m, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ms-msg", children: [
      "L",
      m.line,
      ": ",
      m.message
    ] }, i)),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ms-preview", dangerouslySetInnerHTML: { __html: svg } }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ms-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ms-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ms-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MermaidPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "ms-tbtn", title: "Mermaid Diagram Studio", "aria-label": "Mermaid Studio", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DiagramIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".ms-panel { padding:12px; color:#e6edf8; font:12px/1.5 system-ui,-apple-system,sans-serif; }\n.ms-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }\n.ms-row { display:flex; align-items:center; gap:6px; }\n.ms-chips { display:flex; flex-wrap:wrap; gap:4px; margin-bottom:8px; }\n.ms-panel button { padding:4px 8px; border-radius:6px; border:1px solid #ffffff24; background:#192338; color:#e6edf8; cursor:pointer; font-size:11px; }\n.ms-editor { width:100%; box-sizing:border-box; background:#0e1524; color:#e6edf8; border:1px solid #ffffff28; border-radius:6px; padding:7px; font-family:ui-monospace,Consolas,monospace; font-size:11px; margin-bottom:8px; }\n.ms-status { padding:5px 8px; border-radius:6px; font-weight:600; font-size:11px; margin-bottom:6px; }\n.ms-status.ok { background:#122b22; color:#86efac; }\n.ms-status.bad { background:#3b1820; color:#fecaca; }\n.ms-msg { font-size:11px; color:#fde047; margin-bottom:4px; }\n.ms-preview { margin-top:8px; border:1px solid #ffffff1c; border-radius:8px; overflow:auto; background:#0d1424; padding:4px; }\n.ms-notice { margin-top:8px; padding:6px 8px; border-radius:6px; background:#1c2940; color:#93c5fd; font-size:11px; }\n.ms-mask { position:fixed; inset:0; z-index:9998; background:#00000070; display:grid; place-items:center; padding:16px; }\n.ms-modal { width:min(640px,100%); background:#0f1624; border:1px solid #2b3a59; border-radius:12px; box-shadow:0 16px 48px #000a; }\n.ms-tbtn { width:28px; height:28px; display:inline-grid; place-items:center; border:0; border-radius:6px; background:transparent; color:inherit; cursor:pointer; }\n.ms-tbtn:hover { background:#ffffff14; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "mermaid-studio: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "Diagrams",
      guide: [{ id: "mermaid-studio", order: 24, title: () => "Mermaid Studio", description: () => "Offline Mermaid syntax linter, templates & pure-SVG preview", icon: DiagramIcon }]
    });
  }, "mermaid-studio: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MermaidPanel, {})
  )), "mermaid-studio: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "mermaid-studio-modal", order: 46, inject: () => ({ store }) },
    ModalHost
  )), "mermaid-studio: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "mermaid-studio-trigger", order: 77, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "mermaid-studio: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

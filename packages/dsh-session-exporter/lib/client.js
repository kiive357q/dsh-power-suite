window.__ModuleLoader__.load({id:"dsh-session-exporter",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/exporter.mjs
function redactSecrets(text) {
  let out = String(text || "");
  out = out.replace(/\bsk-(?:proj-|ant-|live-|test-)?[A-Za-z0-9_-]{24,}\b/g, "sk-***REDACTED***");
  out = out.replace(/\bgh[pousr]_[A-Za-z0-9]{25,}\b/g, "gh*_***REDACTED***");
  out = out.replace(/\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g, "AKIA***REDACTED***");
  out = out.replace(/-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, "[PRIVATE KEY REDACTED]");
  out = out.replace(/(Bearer\s+)[A-Za-z0-9._-]{20,}/gi, "$1***REDACTED***");
  return out;
}
function normalizeMessages(entries, { includeTools = false, redact = true } = {}) {
  const messages = [];
  for (const rawEntry of Array.isArray(entries) ? entries : []) {
    const ev = rawEntry?.event ?? rawEntry;
    if (!ev || typeof ev !== "object") continue;
    const type = String(ev.type || "");
    const data = ev.data ?? ev;
    const textOf = (val) => {
      if (typeof val === "string") return val;
      if (Array.isArray(val)) return val.map((p) => typeof p === "string" ? p : p?.text ?? "").join("\n");
      return val ? JSON.stringify(val, null, 2) : "";
    };
    let role = null;
    let body = "";
    if (type.includes("user") || ev.role === "user") {
      role = "user";
      body = textOf(data.content ?? data.text ?? ev.content);
    } else if (type.includes("assistant") || ev.role === "assistant") {
      role = "assistant";
      body = textOf(data.content ?? data.text ?? ev.content);
    } else if (includeTools && (type.includes("tool") || ev.role === "tool")) {
      role = "tool";
      body = textOf(data.output ?? data.result ?? data.arguments ?? ev.content);
    }
    body = body.trim();
    if (!role || !body) continue;
    messages.push({ role, content: redact ? redactSecrets(body) : body });
  }
  return messages;
}
function exportAsMarkdown(entries, { title = "DSH Session Export", includeTools = false, redact = true, exportedAt = (/* @__PURE__ */ new Date()).toISOString() } = {}) {
  const msgs = normalizeMessages(entries, { includeTools, redact });
  const lines = [
    "---",
    `title: "${String(title).replaceAll('"', '\\"')}"`,
    `exported_at: "${exportedAt}"`,
    `messages: ${msgs.length}`,
    `redacted: ${Boolean(redact)}`,
    "---",
    "",
    `# ${title}`,
    ""
  ];
  for (const m of msgs) {
    if (m.role === "user") {
      lines.push("## User", "", m.content, "");
    } else if (m.role === "assistant") {
      lines.push("## Assistant", "", m.content, "");
    } else {
      lines.push("<details><summary>Tool Output</summary>", "", "```text", m.content.slice(0, 4e3), "```", "", "</details>", "");
    }
  }
  return lines.join("\n");
}
function escHtml(s) {
  return String(s || "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}
function exportAsHtml(entries, { title = "DSH Session Export", includeTools = false, redact = true, theme = "dark", exportedAt = (/* @__PURE__ */ new Date()).toISOString() } = {}) {
  const msgs = normalizeMessages(entries, { includeTools, redact });
  const isLight = theme === "light";
  const bg = isLight ? "#f8fafc" : "#0b101b";
  const card = isLight ? "#ffffff" : "#131b2c";
  const ink = isLight ? "#0f172a" : "#e8eefc";
  const muted = isLight ? "#475569" : "#94a3b8";
  const blocks = msgs.map((m) => `
    <article class="msg msg-${m.role}">
      <header>${m.role.toUpperCase()}</header>
      <pre>${escHtml(m.content)}</pre>
    </article>`).join("\n");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escHtml(title)}</title>
<style>
  body { margin:0; padding:32px 20px; background:${bg}; color:${ink}; font:14px/1.6 system-ui,-apple-system,sans-serif; }
  main { max-width:860px; margin:0 auto; }
  h1 { margin:0 0 6px; font-size:22px; }
  .meta { color:${muted}; font-size:12px; margin-bottom:24px; }
  .msg { background:${card}; border:1px solid #64748b33; border-radius:10px; padding:14px 16px; margin-bottom:14px; }
  .msg header { font-size:11px; font-weight:700; letter-spacing:.8px; color:#60a5fa; margin-bottom:6px; }
  .msg-user header { color:#34d399; }
  .msg-tool header { color:#fbbf24; }
  .msg pre { margin:0; white-space:pre-wrap; font:inherit; }
</style>
</head>
<body><main>
  <h1>${escHtml(title)}</h1>
  <div class="meta">Exported ${escHtml(exportedAt)} \xB7 ${msgs.length} messages \xB7 Redacted: ${redact ? "Yes" : "No"}</div>
  ${blocks}
</main></body>
</html>`;
}
function exportAsJson(entries, { title = "DSH Session Export", includeTools = false, redact = true, exportedAt = (/* @__PURE__ */ new Date()).toISOString() } = {}) {
  const messages = normalizeMessages(entries, { includeTools, redact });
  return JSON.stringify({ title, exportedAt, redacted: Boolean(redact), count: messages.length, messages }, null, 2);
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-session-exporter";
var TAB_KIND = "session-exporter";
var inject = ["slots", "sessions"];
function makeModalStore() {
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
function makeTranscriptStore(ctx) {
  let state = { title: "DSH Session", entries: [] };
  let binding;
  let offBinding = () => {
  };
  const ls = /* @__PURE__ */ new Set();
  const emit = () => {
    ls.forEach((fn) => fn());
  };
  const sync = () => {
    try {
      const list = ctx.sessions?.list?.getSnapshot?.()?.byId ?? {};
      const item = Object.values(list).find((x) => (x?.retainedBy?.mainView ?? 0) > 0);
      const id = item?.id;
      const next = id ? ctx.sessions?.binding?.(id) : void 0;
      if (next !== binding) {
        offBinding();
        binding = next;
        offBinding = binding?.eventSource?.subscribe?.(sync) ?? (() => {
        });
      }
      state = {
        title: item?.displayTitle || item?.title || "DSH Session",
        entries: binding?.eventSource?.getSnapshot?.()?.entries ?? []
      };
      emit();
    } catch {
    }
  };
  const offList = ctx.sessions?.list?.subscribe?.(sync) ?? (() => {
  });
  sync();
  return {
    getSnapshot: () => state,
    subscribe: (fn) => {
      ls.add(fn);
      return () => ls.delete(fn);
    },
    dispose: () => {
      offList();
      offBinding();
      ls.clear();
    }
  };
}
function ExportIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polyline", { points: "7 10 12 15 17 10" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "12", y1: "15", x2: "12", y2: "3" })
  ] });
}
function ExporterPanel({ transcriptStore, onClose }) {
  const snap = (0, import_react.useSyncExternalStore)(transcriptStore.subscribe, transcriptStore.getSnapshot, transcriptStore.getSnapshot);
  const [format, setFormat] = (0, import_react.useState)("md");
  const [theme, setTheme] = (0, import_react.useState)("dark");
  const [includeTools, setIncludeTools] = (0, import_react.useState)(false);
  const [redact, setRedact] = (0, import_react.useState)(true);
  const [notice, setNotice] = (0, import_react.useState)("");
  const opts = { title: snap.title, includeTools, redact, theme };
  const msgCount = normalizeMessages(snap.entries, { includeTools, redact }).length;
  const output = format === "html" ? exportAsHtml(snap.entries, opts) : format === "json" ? exportAsJson(snap.entries, opts) : exportAsMarkdown(snap.entries, opts);
  const downloadFile = () => {
    const mime = format === "html" ? "text/html" : format === "json" ? "application/json" : "text/markdown";
    const blob = new Blob([output], { type: `${mime};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${snap.title.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").slice(0, 40) || "session"}.${format}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1e3);
    setNotice(`Downloaded ${a.download}`);
  };
  const copyOut = async () => {
    try {
      await navigator.clipboard.writeText(output);
      setNotice(`Copied ${format.toUpperCase()} (${msgCount} messages) to clipboard.`);
    } catch {
    }
  };
  const saveToDisk = async () => {
    try {
      const r = await fetch("/session-exporter-api/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...opts, format, entries: snap.entries })
      }).then((x) => x.json());
      setNotice(r.ok ? `Saved to ${r.filename} (${r.bytes} B)` : `Save error: ${r.error}`);
    } catch (e) {
      setNotice(`Save failed: ${e.message}`);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "se-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "se-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Session Exporter" }),
      onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "se-meta", children: [
      "Active: ",
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: snap.title }),
      " (",
      msgCount,
      " messages)"
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "se-row", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", { value: format, onChange: (e) => setFormat(e.target.value), children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "md", children: "Markdown (.md)" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "html", children: "Standalone HTML (.html)" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "json", children: "Structured JSON (.json)" })
      ] }),
      format === "html" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", { value: theme, onChange: (e) => setTheme(e.target.value), children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "dark", children: "Dark Theme" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "light", children: "Light Theme" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { className: "se-check", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked: redact, onChange: (e) => setRedact(e.target.checked) }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Auto-redact API keys, tokens & PEM private keys" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { className: "se-check", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked: includeTools, onChange: (e) => setIncludeTools(e.target.checked) }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Include tool call outputs" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "se-row", style: { margin: "8px 0" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "se-primary", onClick: downloadFile, children: "Download" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: copyOut, children: "Copy" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: saveToDisk, children: "Save Local" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "se-pre", children: output.slice(0, 3e3) }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "se-notice", children: notice })
  ] });
}
function ModalHost({ store, transcriptStore }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "se-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "se-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExporterPanel, { transcriptStore, onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "se-tbtn", title: "Export Session (MD / HTML / JSON)", "aria-label": "Session Exporter", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExportIcon, {}) });
}
function apply(ctx) {
  const modal = makeModalStore();
  const transcriptStore = makeTranscriptStore(ctx);
  ctx.effect(() => () => transcriptStore.dispose(), "session-exporter: cleanup");
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".se-panel { padding:12px; color:#e6edf8; font:12px/1.5 system-ui,-apple-system,sans-serif; }\n.se-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }\n.se-meta { color:#9eb0cf; font-size:11px; margin-bottom:8px; }\n.se-row { display:flex; gap:6px; align-items:center; flex-wrap:wrap; margin-bottom:8px; }\n.se-panel select { background:#0e1524; color:#e6edf8; border:1px solid #ffffff28; border-radius:6px; padding:5px 8px; font:inherit; }\n.se-panel button { padding:5px 10px; border-radius:6px; border:1px solid #ffffff24; background:#192338; color:#e6edf8; cursor:pointer; font-size:11px; }\n.se-primary { background:#2563eb33!important; border-color:#60a5fa!important; color:#bfdbfe!important; }\n.se-check { display:flex; align-items:center; gap:7px; font-size:11px; color:#c8d5ec; margin-bottom:5px; }\n.se-pre { background:#0a0f1a; border:1px solid #ffffff1a; border-radius:6px; padding:8px; margin:0; white-space:pre-wrap; max-height:240px; overflow:auto; font-family:ui-monospace,Consolas,monospace; font-size:11px; }\n.se-notice { margin-top:8px; padding:6px 8px; border-radius:6px; background:#1c2940; color:#93c5fd; font-size:11px; }\n.se-mask { position:fixed; inset:0; z-index:9998; background:#00000070; display:grid; place-items:center; padding:16px; }\n.se-modal { width:min(580px,100%); background:#0f1624; border:1px solid #2b3a59; border-radius:12px; box-shadow:0 16px 48px #000a; }\n.se-tbtn { width:28px; height:28px; display:inline-grid; place-items:center; border:0; border-radius:6px; background:transparent; color:inherit; cursor:pointer; }\n.se-tbtn:hover { background:#ffffff14; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "session-exporter: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "Export",
      guide: [{ id: "session-exporter", order: 25, title: () => "Session Exporter", description: () => "Export conversations to Markdown, HTML or JSON with secret redaction", icon: ExportIcon }]
    });
  }, "session-exporter: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExporterPanel, { transcriptStore })
  )), "session-exporter: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "session-exporter-modal", order: 47, inject: () => ({ store: modal, transcriptStore }) },
    ModalHost
  )), "session-exporter: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "session-exporter-trigger", order: 76, inject: () => ({ onOpen: modal.toggle }) },
    ToolbarBtn
  )), "session-exporter: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

window.__ModuleLoader__.load({id:"dsh-log-tailer",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-log-tailer";
var TAB_KIND = "log-tailer";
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
function LogIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M4 6h16M4 12h16M4 18h10" }) });
}
function LogPanel({ onClose }) {
  const [file, setFile] = (0, import_react.useState)("");
  const [level, setLevel] = (0, import_react.useState)("all");
  const [query, setQuery] = (0, import_react.useState)("");
  const [follow, setFollow] = (0, import_react.useState)(false);
  const [data, setData] = (0, import_react.useState)(null);
  const [notice, setNotice] = (0, import_react.useState)("");
  const load = (0, import_react.useCallback)(async () => {
    if (!file.trim()) return;
    try {
      const qs = new URLSearchParams({ file: file.trim(), level, q: query, lines: "150" });
      const r = await fetch(`/log-tailer-api/tail?${qs}`).then((x) => x.json());
      setData(r);
    } catch (e) {
      setNotice(`Error: ${e.message}`);
    }
  }, [file, level, query]);
  (0, import_react.useEffect)(() => {
    if (!follow || !file.trim()) return void 0;
    const id = setInterval(load, 2e3);
    return () => clearInterval(id);
  }, [follow, file, load]);
  const copyErrors = async () => {
    const lines = (data?.entries || []).map((e) => e.text).join("\n");
    if (!lines) return;
    try {
      await navigator.clipboard.writeText(lines);
      setNotice(`Copied ${data.entries.length} redacted line(s).`);
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "lgt-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "lgt-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Log Tailer" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "lgt-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { className: "lgt-follow", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked: follow, onChange: (e) => setFollow(e.target.checked) }),
          " Live 2s"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: copyErrors, children: "Copy Visible" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "lgt-row", style: { marginBottom: 6 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "lgt-input", value: file, onChange: (e) => setFile(e.target.value), placeholder: "Absolute path to .log or .jsonl file..." }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "lgt-primary", onClick: load, children: "Tail" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "lgt-row", style: { marginBottom: 8 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", { value: level, onChange: (e) => setLevel(e.target.value), children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "all", children: "All Levels" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", { value: "error", children: [
          "ERROR (",
          data?.counts?.error ?? 0,
          ")"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", { value: "warn", children: [
          "WARN (",
          data?.counts?.warn ?? 0,
          ")"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", { value: "info", children: [
          "INFO (",
          data?.counts?.info ?? 0,
          ")"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", { value: "debug", children: [
          "DEBUG (",
          data?.counts?.debug ?? 0,
          ")"
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "lgt-input", value: query, onChange: (e) => setQuery(e.target.value), placeholder: "Filter keyword..." })
    ] }),
    data && !data.ok && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "lgt-err", children: data.error }),
    data?.ok && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "lgt-box", children: [
      !data.entries.length && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "lgt-muted", children: "No matching log lines." }),
      data.entries.map((e, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: `lgt-line lgt-${e.level}`, children: e.text }, i))
    ] }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "lgt-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "lgt-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "lgt-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LogPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "lgt-tbtn", title: "Log Tailer", "aria-label": "Log Tailer", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LogIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".lgt-panel { padding:12px; color:#e6edf8; font:12px/1.5 system-ui,-apple-system,sans-serif; }\n.lgt-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }\n.lgt-row { display:flex; align-items:center; gap:6px; }\n.lgt-follow { display:flex; align-items:center; gap:4px; font-size:11px; color:#93a6c8; }\n.lgt-input, .lgt-panel select { background:#0e1524; color:#e6edf8; border:1px solid #ffffff28; border-radius:6px; padding:5px 8px; font:inherit; }\n.lgt-input { flex:1; min-width:0; }\n.lgt-panel button { padding:4px 8px; border-radius:6px; border:1px solid #ffffff24; background:#192338; color:#e6edf8; cursor:pointer; font-size:11px; }\n.lgt-primary { background:#2563eb33!important; border-color:#60a5fa88!important; color:#bfdbfe!important; }\n.lgt-box { background:#090e18; border:1px solid #ffffff1c; border-radius:8px; padding:8px; max-height:300px; overflow:auto; font:11px/1.45 ui-monospace,Consolas,monospace; }\n.lgt-line { padding:1px 4px; border-radius:3px; white-space:pre-wrap; word-break:break-all; }\n.lgt-error { background:#3a161c; color:#fecaca; }\n.lgt-warn { background:#33260f; color:#fde68a; }\n.lgt-info { color:#bfdbfe; }\n.lgt-debug { color:#94a3b8; }\n.lgt-err { padding:8px; border-radius:6px; background:#35161e; color:#fecaca; }\n.lgt-muted { color:#93a6c8; }\n.lgt-notice { margin-top:8px; padding:6px 8px; border-radius:6px; background:#1c2940; color:#93c5fd; font-size:11px; }\n.lgt-mask { position:fixed; inset:0; z-index:9998; background:#00000070; display:grid; place-items:center; padding:16px; }\n.lgt-modal { width:min(720px,100%); background:#0f1624; border:1px solid #2b3a59; border-radius:12px; box-shadow:0 16px 48px #000a; }\n.lgt-tbtn { width:28px; height:28px; display:inline-grid; place-items:center; border:0; border-radius:6px; background:transparent; color:inherit; cursor:pointer; }\n.lgt-tbtn:hover { background:#ffffff14; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "log-tailer: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "Logs",
      guide: [{ id: "log-tailer", order: 29, title: () => "Log Tailer", description: () => "O(1) tail-seek .log/.jsonl viewer with severity filter & redaction", icon: LogIcon }]
    });
  }, "log-tailer: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LogPanel, {})
  )), "log-tailer: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "log-tailer-modal", order: 51, inject: () => ({ store }) },
    ModalHost
  )), "log-tailer: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "log-tailer-trigger", order: 72, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "log-tailer: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

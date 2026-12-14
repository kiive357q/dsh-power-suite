window.__ModuleLoader__.load({id:"dsh-sqlite-studio",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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
var PLUGIN_ID = "dsh-sqlite-studio";
var TAB_KIND = "sqlite-studio";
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
function DbIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ellipse", { cx: "12", cy: "5", rx: "9", ry: "3" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" })
  ] });
}
function SqlitePanel({ onClose }) {
  const [dbPath, setDbPath] = (0, import_react.useState)("");
  const [schema, setSchema] = (0, import_react.useState)(null);
  const [sql, setSql] = (0, import_react.useState)("SELECT name, type FROM sqlite_master ORDER BY name LIMIT 25");
  const [result, setResult] = (0, import_react.useState)(null);
  const [error, setError] = (0, import_react.useState)("");
  const [notice, setNotice] = (0, import_react.useState)("");
  const loadSchema = async () => {
    setError("");
    try {
      const r = await fetch(`/sqlite-studio-api/schema?db=${encodeURIComponent(dbPath.trim())}`).then((x) => x.json());
      if (!r.ok) setError(r.error);
      else setSchema(r);
    } catch (e) {
      setError(e.message);
    }
  };
  const runSql = async (queryOverride) => {
    setError("");
    const targetSql = typeof queryOverride === "string" ? queryOverride : sql;
    if (typeof queryOverride === "string") setSql(queryOverride);
    try {
      const r = await fetch("/sqlite-studio-api/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ db: dbPath.trim(), sql: targetSql, limit: 100 })
      }).then((x) => x.json());
      if (!r.ok) setError(r.error);
      else setResult(r);
    } catch (e) {
      setError(e.message);
    }
  };
  const copyMd = async () => {
    if (!result?.markdown) return;
    try {
      await navigator.clipboard.writeText(result.markdown);
      setNotice("Copied Markdown table to clipboard.");
    } catch {
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "sq-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "sq-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "SQLite Studio (RO)" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "sq-row", children: [
        result?.markdown && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: copyMd, children: "Copy MD" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "sq-row", style: { marginBottom: 8 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "sq-grow", placeholder: "Path to local .db / .sqlite file", value: dbPath, onChange: (e) => setDbPath(e.target.value) }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "sq-primary", onClick: loadSchema, children: "Open" })
    ] }),
    schema?.ok && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "sq-tables", children: schema.tables.map((t) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
      "button",
      {
        type: "button",
        className: "sq-table-chip",
        onClick: () => runSql(`SELECT * FROM "${t.name.replaceAll('"', '""')}" LIMIT 30`),
        title: t.columns.map((c) => `${c.name} ${c.type}`).join(", "),
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: t.name }),
          " ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("small", { children: [
            "(",
            t.rowCount ?? "?",
            ")"
          ] })
        ]
      },
      t.name
    )) }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { className: "sq-sql", rows: 3, value: sql, onChange: (e) => setSql(e.target.value), placeholder: "Read-only SELECT / PRAGMA / EXPLAIN..." }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "sq-row", style: { justifyContent: "space-between", marginBottom: 8 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", { className: "sq-muted", children: "Native Node 22 node:sqlite \xB7 Read-Only Guard" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "sq-primary", onClick: () => runSql(), children: "Run SQL" })
    ] }),
    error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "sq-err", children: error }),
    result?.ok && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "sq-results", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "sq-muted", style: { marginBottom: 6 }, children: [
        result.totalReturned,
        " row(s) in ",
        result.latencyMs,
        " ms",
        result.truncated ? " (capped)" : ""
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "sq-table-wrap", children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tr", { children: result.columns.map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", { children: c }, c)) }) }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", { children: result.rows.map((r, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tr", { children: result.columns.map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", { children: String(r[c] ?? "NULL") }, c)) }, i)) })
      ] }) })
    ] }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "sq-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "sq-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "sq-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SqlitePanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "sq-tbtn", title: "SQLite Studio (Read-Only)", "aria-label": "SQLite Studio", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DbIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".sq-panel { padding:12px; color:#e6edf8; font:12px/1.5 system-ui,-apple-system,sans-serif; }\n.sq-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }\n.sq-row { display:flex; align-items:center; gap:6px; }\n.sq-grow { flex:1; min-width:0; }\n.sq-panel input, .sq-panel textarea { background:#0e1524; color:#e6edf8; border:1px solid #ffffff28; border-radius:6px; padding:5px 8px; font:inherit; box-sizing:border-box; }\n.sq-sql { width:100%; font-family:ui-monospace,Consolas,monospace; font-size:11px; margin-bottom:6px; }\n.sq-panel button { padding:4px 9px; border-radius:6px; border:1px solid #ffffff24; background:#192338; color:#e6edf8; cursor:pointer; font-size:11px; }\n.sq-primary { background:#2563eb33!important; border-color:#60a5fa!important; color:#bfdbfe!important; }\n.sq-tables { display:flex; flex-wrap:wrap; gap:5px; margin-bottom:8px; max-height:100px; overflow-y:auto; }\n.sq-table-chip { background:#121a2a!important; }\n.sq-table-chip small { color:#93a6c8; }\n.sq-err { padding:7px 9px; border-radius:6px; background:#3b1820; color:#fecaca; margin-bottom:8px; }\n.sq-table-wrap { max-height:240px; overflow:auto; border:1px solid #ffffff1a; border-radius:6px; }\n.sq-table-wrap table { width:100%; border-collapse:collapse; font-size:11px; }\n.sq-table-wrap th, .sq-table-wrap td { padding:5px 7px; border-bottom:1px solid #1e293b; text-align:left; max-width:220px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }\n.sq-table-wrap th { background:#121b2d; color:#9eb0cf; position:sticky; top:0; }\n.sq-muted { color:#93a6c8; font-size:11px; }\n.sq-notice { margin-top:8px; padding:6px 8px; border-radius:6px; background:#1c2940; color:#93c5fd; font-size:11px; }\n.sq-mask { position:fixed; inset:0; z-index:9998; background:#00000070; display:grid; place-items:center; padding:16px; }\n.sq-modal { width:min(680px,100%); background:#0f1624; border:1px solid #2b3a59; border-radius:12px; box-shadow:0 16px 48px #000a; }\n.sq-tbtn { width:28px; height:28px; display:inline-grid; place-items:center; border:0; border-radius:6px; background:transparent; color:inherit; cursor:pointer; }\n.sq-tbtn:hover { background:#ffffff14; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "sqlite-studio: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "SQLite",
      guide: [{ id: "sqlite-studio", order: 22, title: () => "SQLite Studio", description: () => "Zero-dependency read-only SQLite explorer & SQL runner", icon: DbIcon }]
    });
  }, "sqlite-studio: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SqlitePanel, {})
  )), "sqlite-studio: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "sqlite-studio-modal", order: 44, inject: () => ({ store }) },
    ModalHost
  )), "sqlite-studio: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "sqlite-studio-trigger", order: 79, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "sqlite-studio: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

window.__ModuleLoader__.load({id:"dsh-health-monitor",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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
var PLUGIN_ID = "dsh-health-monitor";
var TAB_KIND = "health-monitor";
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
function PulseIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polyline", { points: "22 12 18 12 15 21 9 3 6 12 2 12" }) });
}
function HealthPanel({ onClose }) {
  const [data, setData] = (0, import_react.useState)(null);
  const [name, setName] = (0, import_react.useState)("");
  const [url, setUrl] = (0, import_react.useState)("");
  const [busy, setBusy] = (0, import_react.useState)(false);
  const [notice, setNotice] = (0, import_react.useState)("");
  const check = (0, import_react.useCallback)(async () => {
    setBusy(true);
    try {
      const r = await fetch("/health-monitor-api/check").then((x) => x.json());
      setData(r);
    } catch (e) {
      setNotice(`Check failed: ${e.message}`);
    } finally {
      setBusy(false);
    }
  }, []);
  (0, import_react.useEffect)(() => {
    check();
    const id = setInterval(check, 8e3);
    return () => clearInterval(id);
  }, [check]);
  const addTarget = async (e) => {
    e.preventDefault();
    if (!url.trim()) return;
    const r = await fetch("/health-monitor-api/targets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim() || url.trim(), url: url.trim() })
    }).then((x) => x.json());
    if (r.ok) {
      setName("");
      setUrl("");
      setNotice(`Added "${r.target.name}"`);
      check();
    } else {
      setNotice(r.error || "Add failed");
    }
  };
  const delTarget = async (id) => {
    await fetch(`/health-monitor-api/targets?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    check();
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "hm-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "hm-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("strong", { children: [
        "Health Monitor ",
        data ? `(${data.onlineCount}/${data.total})` : ""
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "hm-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "hm-primary", disabled: busy, onClick: check, children: busy ? "..." : "Probe All" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", { className: "hm-form", onSubmit: addTarget, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "hm-input", value: name, onChange: (e) => setName(e.target.value), placeholder: "Service name" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "hm-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "hm-input", value: url, onChange: (e) => setUrl(e.target.value), placeholder: "http://127.0.0.1:8080/health" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "submit", children: "Add" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "hm-list", children: (data?.results || []).map((r) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: `hm-card ${r.online ? "up" : "down"}`, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "hm-row", style: { justifyContent: "space-between" }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("i", { className: `hm-dot ${r.online ? "up" : "down"}` }),
          " ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: r.name })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "hm-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("small", { children: [
            r.online ? `HTTP ${r.status}` : r.error || `HTTP ${r.status}`,
            " \xB7 ",
            r.latencyMs,
            "ms"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "hm-x", onClick: () => delTarget(r.id), children: "\xD7" })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { className: "hm-url", children: r.url })
    ] }, r.id)) }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "hm-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "hm-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "hm-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(HealthPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "hm-tbtn", title: "Service Health Monitor", "aria-label": "Health Monitor", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PulseIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".hm-panel { padding:12px; color:#e6edf8; font:12px/1.5 system-ui,-apple-system,sans-serif; }\n.hm-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }\n.hm-row { display:flex; align-items:center; gap:6px; }\n.hm-form { display:flex; flex-direction:column; gap:5px; margin-bottom:10px; }\n.hm-input { flex:1; min-width:0; background:#0e1524; color:#e6edf8; border:1px solid #ffffff28; border-radius:6px; padding:5px 8px; font:inherit; }\n.hm-panel button { padding:4px 8px; border-radius:6px; border:1px solid #ffffff24; background:#192338; color:#e6edf8; cursor:pointer; font-size:11px; }\n.hm-primary { background:#2563eb33!important; border-color:#60a5fa88!important; color:#bfdbfe!important; }\n.hm-x { padding:1px 5px!important; font-size:10px!important; }\n.hm-list { display:flex; flex-direction:column; gap:6px; max-height:300px; overflow-y:auto; }\n.hm-card { padding:7px 9px; border-radius:8px; border:1px solid #ffffff1a; background:#11192a; }\n.hm-card.up { border-color:#34d39944; }\n.hm-card.down { border-color:#f8717133; }\n.hm-dot { display:inline-block; width:8px; height:8px; border-radius:50%; }\n.hm-dot.up { background:#34d399; }\n.hm-dot.down { background:#f87171; }\n.hm-url { display:block; margin-top:3px; font-size:10px; color:#93a6c8; word-break:break-all; }\n.hm-notice { margin-top:8px; padding:6px 8px; border-radius:6px; background:#1c2940; color:#93c5fd; font-size:11px; }\n.hm-mask { position:fixed; inset:0; z-index:9998; background:#00000070; display:grid; place-items:center; padding:16px; }\n.hm-modal { width:min(540px,100%); background:#0f1624; border:1px solid #2b3a59; border-radius:12px; box-shadow:0 16px 48px #000a; }\n.hm-tbtn { width:28px; height:28px; display:inline-grid; place-items:center; border:0; border-radius:6px; background:transparent; color:inherit; cursor:pointer; }\n.hm-tbtn:hover { background:#ffffff14; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "health-monitor: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "Health",
      guide: [{ id: "health-monitor", order: 31, title: () => "Health Monitor", description: () => "Concurrent local dev & AI endpoint HTTP health monitor", icon: PulseIcon }]
    });
  }, "health-monitor: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(HealthPanel, {})
  )), "health-monitor: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "health-monitor-modal", order: 53, inject: () => ({ store }) },
    ModalHost
  )), "health-monitor: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "health-monitor-trigger", order: 70, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "health-monitor: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

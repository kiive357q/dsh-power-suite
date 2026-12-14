window.__ModuleLoader__.load({id:"dsh-env-template-gen",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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
var PLUGIN_ID = "dsh-env-template-gen";
var TAB_KIND = "env-template-gen";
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
function LockDocIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "3", y: "11", width: "18", height: "11", rx: "2" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M7 11V7a5 5 0 0 1 10 0v4" })
  ] });
}
function EnvGenPanel({ onClose }) {
  const [cwd, setCwd] = (0, import_react.useState)("");
  const [data, setData] = (0, import_react.useState)(null);
  const [notice, setNotice] = (0, import_react.useState)("");
  const inspect = (0, import_react.useCallback)(async () => {
    try {
      const qs = cwd.trim() ? `?cwd=${encodeURIComponent(cwd.trim())}` : "";
      const r = await fetch(`/env-template-api/inspect${qs}`).then((x) => x.json());
      setData(r);
    } catch (e) {
      setNotice(`Inspect failed: ${e.message}`);
    }
  }, [cwd]);
  (0, import_react.useEffect)(() => {
    inspect();
  }, [inspect]);
  const writeExample = async () => {
    const r = await fetch("/env-template-api/write-example", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cwd: cwd.trim() || void 0 })
    }).then((x) => x.json());
    setNotice(r.ok ? `Wrote ${r.written} (${r.sensitiveCount} secrets masked)` : `Error: ${r.error}`);
  };
  const copyTemplate = async () => {
    if (!data?.exampleTemplate) return;
    try {
      await navigator.clipboard.writeText(data.exampleTemplate);
      setNotice("Copied safe .env.example template.");
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "etg-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "etg-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: ".env Template Gen" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "etg-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: inspect, children: "Scan" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "etg-row", style: { marginBottom: 8 }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "etg-input", value: cwd, onChange: (e) => setCwd(e.target.value), placeholder: "Workspace directory containing .env (blank = cwd)" }) }),
    !data?.ok ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: "etg-muted", children: data?.error || "No .env file found in workspace." }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "etg-meta", children: [
        "Keys: ",
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: data.uniqueKeys }),
        " \xB7 Masked secrets: ",
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: data.sensitiveCount }),
        " \xB7 Duplicates: ",
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: data.duplicates.length })
      ] }),
      data.duplicates.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "etg-warn", children: [
        "Duplicate keys: ",
        data.duplicates.map((d) => `${d.key} (L${d.firstLine}, L${d.dupLine})`).join(", ")
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "etg-pre", children: data.exampleTemplate }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "etg-row", style: { marginTop: 8 }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "etg-primary", onClick: copyTemplate, children: "Copy .env.example" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: writeExample, children: "Write .env.example to Disk" })
      ] })
    ] }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "etg-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "etg-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "etg-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(EnvGenPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "etg-tbtn", title: ".env Template Generator", "aria-label": ".env Template Generator", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LockDocIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".etg-panel { padding:12px; color:#e6edf8; font:12px/1.5 system-ui,-apple-system,sans-serif; }\n.etg-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }\n.etg-row { display:flex; align-items:center; gap:6px; }\n.etg-input { flex:1; background:#0e1524; color:#e6edf8; border:1px solid #ffffff28; border-radius:6px; padding:5px 8px; font:inherit; }\n.etg-panel button { padding:4px 8px; border-radius:6px; border:1px solid #ffffff24; background:#192338; color:#e6edf8; cursor:pointer; font-size:11px; }\n.etg-primary { background:#2563eb33!important; border-color:#60a5fa88!important; color:#bfdbfe!important; }\n.etg-meta { font-size:11px; color:#9eb0cf; margin-bottom:6px; }\n.etg-warn { padding:6px 8px; border-radius:6px; background:#33260f; color:#fde68a; margin-bottom:6px; font-size:11px; }\n.etg-pre { background:#0a0f1a; border:1px solid #ffffff1c; border-radius:8px; padding:9px; margin:0; max-height:240px; overflow:auto; white-space:pre-wrap; font:11px/1.45 ui-monospace,Consolas,monospace; }\n.etg-muted { color:#93a6c8; font-size:11px; }\n.etg-notice { margin-top:8px; padding:6px 8px; border-radius:6px; background:#1c2940; color:#93c5fd; font-size:11px; }\n.etg-mask { position:fixed; inset:0; z-index:9998; background:#00000070; display:grid; place-items:center; padding:16px; }\n.etg-modal { width:min(580px,100%); background:#0f1624; border:1px solid #2b3a59; border-radius:12px; box-shadow:0 16px 48px #000a; }\n.etg-tbtn { width:28px; height:28px; display:inline-grid; place-items:center; border:0; border-radius:6px; background:transparent; color:inherit; cursor:pointer; }\n.etg-tbtn:hover { background:#ffffff14; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "env-template-gen: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => ".env Gen",
      guide: [{ id: "env-template-gen", order: 35, title: () => ".env Template Gen", description: () => "Zero-leak .env structure auditor & safe .env.example generator", icon: LockDocIcon }]
    });
  }, "env-template-gen: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(EnvGenPanel, {})
  )), "env-template-gen: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "env-template-gen-modal", order: 57, inject: () => ({ store }) },
    ModalHost
  )), "env-template-gen: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "env-template-gen-trigger", order: 66, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "env-template-gen: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

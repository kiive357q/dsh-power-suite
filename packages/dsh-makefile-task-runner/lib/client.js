window.__ModuleLoader__.load({id:"dsh-makefile-task-runner",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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
var PLUGIN_ID = "dsh-makefile-task-runner";
var TAB_KIND = "makefile-task-runner";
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
function PlayListIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "4", y1: "6", x2: "15", y2: "6" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "4", y1: "12", x2: "15", y2: "12" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "4", y1: "18", x2: "11", y2: "18" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polygon", { points: "16 14 21 17 16 20 16 14" })
  ] });
}
function TasksCatalogPanel({ onClose }) {
  const [cwd, setCwd] = (0, import_react.useState)("");
  const [filter, setFilter] = (0, import_react.useState)("");
  const [data, setData] = (0, import_react.useState)({ cwd: "", tasks: [], sources: [] });
  const [err, setErr] = (0, import_react.useState)("");
  const [notice, setNotice] = (0, import_react.useState)("");
  const loadTasks = async (dir) => {
    setErr("");
    try {
      const qs = dir ? `?cwd=${encodeURIComponent(dir)}` : "";
      const resp = await fetch(`/tasks-api/discover${qs}`);
      const json = await resp.json();
      if (!json.ok) throw new Error(json.error || "Failed to discover tasks");
      setData(json);
    } catch (e) {
      setErr(e.message);
    }
  };
  (0, import_react.useEffect)(() => {
    loadTasks("");
  }, []);
  const filtered = (0, import_react.useMemo)(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return data.tasks || [];
    return (data.tasks || []).filter(
      (t) => t.name.toLowerCase().includes(q) || t.source.toLowerCase().includes(q) || t.detail.toLowerCase().includes(q)
    );
  }, [data.tasks, filter]);
  const copyCmd = async (cmd) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setNotice(`Copied "${cmd}"`);
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "tsk-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "tsk-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Task & Script Catalog" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "tsk-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "tsk-primary", onClick: () => loadTasks(cwd), children: "Scan" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "tsk-row", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "text", value: cwd, onChange: (e) => setCwd(e.target.value), placeholder: "Workspace directory (blank = default cwd)" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "text", value: filter, onChange: (e) => setFilter(e.target.value), placeholder: "Filter tasks..." })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "tsk-meta", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
        "Found: ",
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: filtered.length })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
        "Sources: ",
        (data.sources || []).join(", ") || "none"
      ] })
    ] }),
    err && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "tsk-err", children: err }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "tsk-list", children: !filtered.length ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "tsk-empty", children: "No matching tasks found in workspace." }) : filtered.map((t, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "tsk-item", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "tsk-top", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "tsk-src", children: t.source }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: t.run }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: () => copyCmd(t.run), children: "Copy" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", { children: t.detail })
    ] }, `${t.source}-${t.name}-${i}`)) }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "tsk-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "tsk-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "tsk-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TasksCatalogPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "tsk-tbtn", title: "Workspace Task & Script Catalog (package.json, Makefile, justfile, pyproject)", "aria-label": "Task Catalog", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PlayListIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".tsk-tbtn {\n  display: inline-flex; align-items: center; justify-content: center;\n  width: 28px; height: 28px; border: 0; border-radius: 6px;\n  background: transparent; color: inherit; cursor: pointer;\n}\n.tsk-tbtn:hover { background: rgba(128,128,128,.16); }\n.tsk-mask {\n  position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;\n  background: rgba(10,12,18,.56); backdrop-filter: blur(2px);\n}\n.tsk-modal {\n  width: min(740px, 94vw); max-height: 86vh; overflow: auto; border-radius: 12px;\n  background: var(--bg-primary, #14171f); color: var(--text-primary, #e7eaf0);\n  border: 1px solid rgba(148,163,184,.25); padding: 14px;\n}\n.tsk-panel { display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; }\n.tsk-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }\n.tsk-row { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }\n.tsk-panel input {\n  flex: 1; min-width: 160px; font-size: 12px; padding: 6px 8px; border-radius: 6px;\n  border: 1px solid rgba(148,163,184,.28); background: rgba(15,23,42,.38); color: inherit;\n}\n.tsk-panel button {\n  border: 1px solid rgba(148,163,184,.3); border-radius: 6px; padding: 3px 9px;\n  background: rgba(148,163,184,.12); color: inherit; cursor: pointer; font-size: 12px;\n}\n.tsk-panel button.tsk-primary { background: #2563eb; border-color: #2563eb; color: #fff; }\n.tsk-meta { display: flex; gap: 12px; font-size: 12px; opacity: .85; }\n.tsk-err { color: #f87171; padding: 6px 8px; border-radius: 6px; background: rgba(239,68,68,.14); }\n.tsk-list { display: flex; flex-direction: column; gap: 5px; max-height: 300px; overflow: auto; }\n.tsk-item { display: flex; flex-direction: column; gap: 3px; padding: 6px 8px; border-radius: 6px; background: rgba(148,163,184,.08); }\n.tsk-top { display: flex; align-items: center; gap: 8px; }\n.tsk-top button { margin-left: auto; }\n.tsk-src { font-size: 10.5px; padding: 1px 6px; border-radius: 99px; background: rgba(56,189,248,.18); color: #7dd3fc; }\n.tsk-item small { opacity: .78; font-size: 11px; }\n.tsk-empty { opacity: .7; }\n.tsk-notice { font-size: 11.5px; color: #38bdf8; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "makefile-task-runner: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "Task Catalog",
      guide: [{ id: "makefile-task-runner", order: 58, title: () => "Task & Script Catalog", description: () => "Read-only package.json, Makefile, justfile & pyproject task explorer", icon: PlayListIcon }]
    });
  }, "makefile-task-runner: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TasksCatalogPanel, {})
  )), "makefile-task-runner: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "makefile-task-runner-modal", order: 80, inject: () => ({ store }) },
    ModalHost
  )), "makefile-task-runner: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "makefile-task-runner-trigger", order: 43, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "makefile-task-runner: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

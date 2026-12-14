window.__ModuleLoader__.load({id:"dsh-git-stats-heatmap",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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
var PLUGIN_ID = "dsh-git-stats-heatmap";
var TAB_KIND = "git-stats-heatmap";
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
function GridIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "3", y: "3", width: "7", height: "7", rx: "1" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "14", y: "3", width: "7", height: "7", rx: "1" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "14", y: "14", width: "7", height: "7", rx: "1" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "3", y: "14", width: "7", height: "7", rx: "1" })
  ] });
}
function cellColor(count, max) {
  if (!count) return "#162033";
  const ratio = count / Math.max(1, max);
  if (ratio > 0.75) return "#34d399";
  if (ratio > 0.45) return "#10b981";
  if (ratio > 0.2) return "#059669";
  return "#065f46";
}
function HeatmapPanel({ onClose }) {
  const [cwd, setCwd] = (0, import_react.useState)("");
  const [data, setData] = (0, import_react.useState)(null);
  const load = (0, import_react.useCallback)(async () => {
    try {
      const qs = new URLSearchParams({ days: "84" });
      if (cwd.trim()) qs.set("cwd", cwd.trim());
      const r = await fetch(`/git-stats-api/stats?${qs}`).then((x) => x.json());
      setData(r);
    } catch {
    }
  }, [cwd]);
  (0, import_react.useEffect)(() => {
    load();
  }, [load]);
  const cells = data?.cells || [];
  const cols = Math.ceil(cells.length / 7);
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "gsh-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "gsh-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Git Activity Heatmap" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "gsh-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: load, children: "Refresh" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "gsh-row", style: { marginBottom: 8 }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "gsh-input", value: cwd, onChange: (e) => setCwd(e.target.value), placeholder: "Git repo path (blank = current cwd)" }) }),
    !data?.ok ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: "gsh-muted", children: data?.error || "Not inside a Git repository." }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "gsh-meta", children: [
        "Last 12 weeks: ",
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: data.totalCommits }),
        " commits \xB7 ",
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: data.activeDays }),
        " active days \xB7 peak ",
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: data.maxDayCount }),
        "/day"
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "gsh-svg-wrap", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", { viewBox: `0 0 ${cols * 14 + 4} ${7 * 14 + 4}`, width: "100%", "aria-label": "12-week commit heatmap", children: cells.map((c, idx) => {
        const col = Math.floor(idx / 7);
        const row = idx % 7;
        return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
          "rect",
          {
            x: col * 14 + 2,
            y: row * 14 + 2,
            width: "11",
            height: "11",
            rx: "2",
            fill: cellColor(c.count, data.maxDayCount),
            children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("title", { children: `${c.day}: ${c.count} commit(s)` })
          },
          c.day
        );
      }) }) }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "gsh-card", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", { children: "TOP CONTRIBUTORS" }),
        (data.topAuthors || []).map((a) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "gsh-row", style: { justifyContent: "space-between", marginTop: 4 }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: a.author }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: a.count })
        ] }, a.author))
      ] })
    ] })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "gsh-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "gsh-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(HeatmapPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "gsh-tbtn", title: "Git Activity Heatmap", "aria-label": "Git Heatmap", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(GridIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".gsh-panel { padding:12px; color:#e6edf8; font:12px/1.5 system-ui,-apple-system,sans-serif; }\n.gsh-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }\n.gsh-row { display:flex; align-items:center; gap:6px; }\n.gsh-input { flex:1; background:#0e1524; color:#e6edf8; border:1px solid #ffffff28; border-radius:6px; padding:5px 8px; font:inherit; }\n.gsh-panel button { padding:4px 8px; border-radius:6px; border:1px solid #ffffff24; background:#192338; color:#e6edf8; cursor:pointer; font-size:11px; }\n.gsh-meta { font-size:11px; color:#9eb0cf; margin-bottom:8px; }\n.gsh-svg-wrap { padding:8px; border-radius:8px; background:#0a0f1a; border:1px solid #ffffff1a; margin-bottom:10px; }\n.gsh-card { padding:8px 10px; border-radius:8px; background:#11192a; border:1px solid #ffffff1a; font-size:11px; }\n.gsh-card small { color:#93a6c8; font-size:10px; }\n.gsh-muted { color:#93a6c8; font-size:11px; }\n.gsh-mask { position:fixed; inset:0; z-index:9998; background:#00000070; display:grid; place-items:center; padding:16px; }\n.gsh-modal { width:min(540px,100%); background:#0f1624; border:1px solid #2b3a59; border-radius:12px; box-shadow:0 16px 48px #000a; }\n.gsh-tbtn { width:28px; height:28px; display:inline-grid; place-items:center; border:0; border-radius:6px; background:transparent; color:inherit; cursor:pointer; }\n.gsh-tbtn:hover { background:#ffffff14; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "git-stats-heatmap: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "Git Stats",
      guide: [{ id: "git-stats-heatmap", order: 45, title: () => "Git Activity Heatmap", description: () => "12-week SVG commit heatmap & contributor analytics", icon: GridIcon }]
    });
  }, "git-stats-heatmap: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(HeatmapPanel, {})
  )), "git-stats-heatmap: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "git-stats-heatmap-modal", order: 67, inject: () => ({ store }) },
    ModalHost
  )), "git-stats-heatmap: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "git-stats-heatmap-trigger", order: 56, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "git-stats-heatmap: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

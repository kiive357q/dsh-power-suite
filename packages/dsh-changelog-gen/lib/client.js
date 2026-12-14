window.__ModuleLoader__.load({id:"dsh-changelog-gen",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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
var PLUGIN_ID = "dsh-changelog-gen";
var TAB_KIND = "changelog-gen";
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
function ReleaseIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "7", y1: "7", x2: "7.01", y2: "7" })
  ] });
}
function ChangelogPanel({ onClose }) {
  const [cwd, setCwd] = (0, import_react.useState)("");
  const [since, setSince] = (0, import_react.useState)("");
  const [includeChore, setIncludeChore] = (0, import_react.useState)(false);
  const [data, setData] = (0, import_react.useState)(null);
  const [notice, setNotice] = (0, import_react.useState)("");
  const load = (0, import_react.useCallback)(async () => {
    try {
      const qs = new URLSearchParams();
      if (cwd.trim()) qs.set("cwd", cwd.trim());
      if (since) qs.set("since", since);
      if (includeChore) qs.set("includeChore", "1");
      const r = await fetch(`/changelog-api/generate?${qs}`).then((x) => x.json());
      setData(r);
    } catch (e) {
      setNotice(`Load error: ${e.message}`);
    }
  }, [cwd, since, includeChore]);
  (0, import_react.useEffect)(() => {
    load();
  }, [load]);
  const copyMd = async () => {
    if (!data?.markdown) return;
    try {
      await navigator.clipboard.writeText(data.markdown);
      setNotice(`Copied ${data.semver?.next || "changelog"} Markdown.`);
    } catch {
      setNotice("Clipboard unavailable; copy directly from box.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "clg-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "clg-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Changelog Generator" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "clg-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: load, children: "Refresh" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "clg-row", style: { marginBottom: 8 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "clg-input", placeholder: "Repo path (blank = current cwd)", value: cwd, onChange: (e) => setCwd(e.target.value) }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", { value: since, onChange: (e) => setSince(e.target.value), children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "", children: "Auto (Latest Tag)" }),
        (data?.tags || []).map((tag) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: tag, children: tag }, tag))
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { className: "clg-check", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked: includeChore, onChange: (e) => setIncludeChore(e.target.checked) }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Include chore / ci / style commits" })
    ] }),
    !data?.ok ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: "clg-muted", children: data?.error || "Not inside a Git repository." }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "clg-banner", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", { children: "Recommended Next Release" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: data.semver.next }),
            " ",
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "clg-pill", children: data.semver.bump })
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "clg-primary", onClick: copyMd, children: "Copy Markdown" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "clg-muted", style: { marginBottom: 6 }, children: [
        data.semver.reason,
        " (",
        data.commitCount,
        " commits in ",
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: data.range }),
        ")"
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "clg-pre", children: data.markdown })
    ] }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "clg-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "clg-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "clg-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChangelogPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "clg-tbtn", title: "Changelog & Semver Generator", "aria-label": "Changelog Generator", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReleaseIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".clg-panel { padding:12px; color:#e6edf8; font:12px/1.5 system-ui,-apple-system,sans-serif; }\n.clg-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }\n.clg-row { display:flex; align-items:center; gap:6px; }\n.clg-input, .clg-panel select { background:#0e1524; color:#e6edf8; border:1px solid #ffffff28; border-radius:6px; padding:5px 8px; font:inherit; }\n.clg-input { flex:1; min-width:0; }\n.clg-panel button { padding:4px 9px; border-radius:6px; border:1px solid #ffffff24; background:#192338; color:#e6edf8; cursor:pointer; font-size:11px; }\n.clg-primary { background:#2563eb33!important; border-color:#60a5fa88!important; color:#bfdbfe!important; }\n.clg-check { display:flex; align-items:center; gap:7px; margin-bottom:8px; color:#b7c5df; }\n.clg-banner { display:flex; align-items:center; justify-content:space-between; padding:8px 10px; border-radius:8px; border:1px solid #60a5fa44; background:#121e33; margin-bottom:6px; }\n.clg-banner small { display:block; color:#93a6c8; font-size:10px; }\n.clg-pill { margin-left:6px; padding:1px 6px; border-radius:99px; font-size:10px; background:#34d39926; color:#86efac; }\n.clg-pre { background:#0a0f1a; border:1px solid #ffffff1c; border-radius:8px; padding:10px; margin:0; max-height:280px; overflow:auto; white-space:pre-wrap; font:11px/1.5 ui-monospace,Consolas,monospace; }\n.clg-muted { color:#93a6c8; font-size:11px; }\n.clg-notice { margin-top:8px; padding:6px 8px; border-radius:6px; background:#1c2940; color:#93c5fd; font-size:11px; }\n.clg-mask { position:fixed; inset:0; z-index:9998; background:#00000070; display:grid; place-items:center; padding:16px; }\n.clg-modal { width:min(640px,100%); background:#0f1624; border:1px solid #2b3a59; border-radius:12px; box-shadow:0 16px 48px #000a; }\n.clg-tbtn { width:28px; height:28px; display:inline-grid; place-items:center; border:0; border-radius:6px; background:transparent; color:inherit; cursor:pointer; }\n.clg-tbtn:hover { background:#ffffff14; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "changelog-gen: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "Changelog",
      guide: [{ id: "changelog-gen", order: 24, title: () => "Changelog Generator", description: () => "Conventional Commits parser, Semver bumper & release notes builder", icon: ReleaseIcon }]
    });
  }, "changelog-gen: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChangelogPanel, {})
  )), "changelog-gen: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "changelog-gen-modal", order: 46, inject: () => ({ store }) },
    ModalHost
  )), "changelog-gen: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "changelog-gen-trigger", order: 77, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "changelog-gen: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

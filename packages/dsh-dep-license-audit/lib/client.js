window.__ModuleLoader__.load({id:"dsh-dep-license-audit",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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
var PLUGIN_ID = "dsh-dep-license-audit";
var TAB_KIND = "dep-license-audit";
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
function ScaleIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M12 3v18M5 7h14M6 7l-3 7h6l-3-7zm12 0l-3 7h6l-3-7z" }) });
}
function LicensePanel({ onClose }) {
  const [cwd, setCwd] = (0, import_react.useState)("");
  const [data, setData] = (0, import_react.useState)(null);
  const [notice, setNotice] = (0, import_react.useState)("");
  const scan = (0, import_react.useCallback)(async () => {
    try {
      const qs = cwd.trim() ? `?cwd=${encodeURIComponent(cwd.trim())}` : "";
      const r = await fetch(`/license-audit-api/audit${qs}`).then((x) => x.json());
      setData(r);
    } catch (e) {
      setNotice(`Error: ${e.message}`);
    }
  }, [cwd]);
  (0, import_react.useEffect)(() => {
    scan();
  }, [scan]);
  const copyMd = async () => {
    if (!data?.markdown) return;
    try {
      await navigator.clipboard.writeText(data.markdown);
      setNotice("Copied SBOM License Markdown.");
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dla-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dla-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "License Auditor" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dla-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "dla-primary", onClick: copyMd, children: "Copy SBOM" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dla-row", style: { marginBottom: 8 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "dla-input", value: cwd, onChange: (e) => setCwd(e.target.value), placeholder: "Project folder with package.json (blank = cwd)" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: scan, children: "Scan" })
    ] }),
    !data?.ok ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: "dla-muted", children: data?.error || "No package.json found." }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dla-summary", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: data.projectName }),
          " (",
          data.projectLicense,
          ")"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
          "Permissive: ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { className: "ok", children: data.countsByRisk.permissive }),
          " \xB7 Copyleft: ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { className: "bad", children: data.countsByRisk.strong_copyleft }),
          " \xB7 Review: ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: data.countsByRisk.review })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dla-list", children: [
        !data.items.length && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dla-muted", children: "Zero direct dependencies (pure zero-bloat package!)." }),
        data.items.map((it) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: `dla-item risk-${it.risk}`, children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: it.name }),
            " ",
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("small", { children: [
              "(",
              it.scope,
              " \xB7 ",
              it.installedVersion || it.spec,
              ")"
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: it.license })
        ] }, it.name))
      ] })
    ] }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dla-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dla-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dla-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LicensePanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "dla-tbtn", title: "Dependency License Auditor", "aria-label": "License Auditor", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ScaleIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".dla-panel { padding:12px; color:#e6edf8; font:12px/1.5 system-ui,-apple-system,sans-serif; }\n.dla-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }\n.dla-row { display:flex; align-items:center; gap:6px; }\n.dla-input { flex:1; background:#0e1524; color:#e6edf8; border:1px solid #ffffff28; border-radius:6px; padding:5px 8px; font:inherit; }\n.dla-panel button { padding:4px 8px; border-radius:6px; border:1px solid #ffffff24; background:#192338; color:#e6edf8; cursor:pointer; font-size:11px; }\n.dla-primary { background:#2563eb33!important; border-color:#60a5fa88!important; color:#bfdbfe!important; }\n.dla-summary { display:flex; flex-direction:column; gap:2px; padding:8px; border-radius:8px; background:#11192a; border:1px solid #ffffff1a; margin-bottom:8px; font-size:11px; }\n.dla-summary .ok { color:#86efac; }\n.dla-summary .bad { color:#fecaca; }\n.dla-list { display:flex; flex-direction:column; gap:5px; max-height:260px; overflow-y:auto; }\n.dla-item { display:flex; justify-content:space-between; align-items:center; padding:6px 8px; border-radius:6px; border:1px solid #ffffff16; background:#121928; font-size:11px; }\n.dla-item.risk-strong_copyleft { border-color:#f8717166; background:#2b1218; color:#fecaca; }\n.dla-muted { color:#93a6c8; font-size:11px; }\n.dla-notice { margin-top:8px; padding:6px 8px; border-radius:6px; background:#1c2940; color:#93c5fd; font-size:11px; }\n.dla-mask { position:fixed; inset:0; z-index:9998; background:#00000070; display:grid; place-items:center; padding:16px; }\n.dla-modal { width:min(620px,100%); background:#0f1624; border:1px solid #2b3a59; border-radius:12px; box-shadow:0 16px 48px #000a; }\n.dla-tbtn { width:28px; height:28px; display:inline-grid; place-items:center; border:0; border-radius:6px; background:transparent; color:inherit; cursor:pointer; }\n.dla-tbtn:hover { background:#ffffff14; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "dep-license-audit: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "Licenses",
      guide: [{ id: "dep-license-audit", order: 44, title: () => "License Auditor", description: () => "Offline SPDX dependency license classifier & Markdown SBOM exporter", icon: ScaleIcon }]
    });
  }, "dep-license-audit: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LicensePanel, {})
  )), "dep-license-audit: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "dep-license-audit-modal", order: 66, inject: () => ({ store }) },
    ModalHost
  )), "dep-license-audit: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "dep-license-audit-trigger", order: 57, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "dep-license-audit: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

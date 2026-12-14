window.__ModuleLoader__.load({id:"dsh-url-query-studio",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/url-core.mjs
var TRACKING_KEYS = /* @__PURE__ */ new Set([
  "fbclid",
  "gclid",
  "dclid",
  "gbraid",
  "wbraid",
  "msclkid",
  "yclid",
  "ttclid",
  "mc_cid",
  "mc_eid",
  "igshid",
  "spm",
  "si",
  "ref_src",
  "ref_url",
  "vero_id",
  "_hsenc",
  "_hsmi",
  "mkt_tok"
]);
function isTrackingParam(key) {
  const k = String(key ?? "").toLowerCase();
  return k.startsWith("utm_") || TRACKING_KEYS.has(k);
}
function parseUrlBreakdown(rawUrl) {
  const u = new URL(String(rawUrl ?? "").trim());
  const params = [];
  for (const [key, value] of u.searchParams.entries()) {
    params.push({ key, value, isTracker: isTrackingParam(key) });
  }
  const warnings = [];
  if (u.username || u.password) warnings.push("Embedded credentials in URL (security risk).");
  if (u.hostname.split(".").some((label) => label.startsWith("xn--"))) {
    warnings.push(`Punycode / IDN label detected in host "${u.hostname}" (check for homograph spoofing).`);
  }
  const trackerCount = params.filter((p) => p.isTracker).length;
  return {
    href: u.href,
    protocol: u.protocol,
    hostname: u.hostname,
    port: u.port || "",
    pathname: u.pathname,
    hash: u.hash,
    hasCredentials: Boolean(u.username || u.password),
    params,
    trackerCount,
    warnings
  };
}
function cleanTrackingUrl(rawUrl, { sortParams = false } = {}) {
  const u = new URL(String(rawUrl ?? "").trim());
  const removed = [];
  const kept = [];
  for (const [k, v] of u.searchParams.entries()) {
    if (isTrackingParam(k)) removed.push(k);
    else kept.push([k, v]);
  }
  if (sortParams) kept.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));
  u.search = "";
  for (const [k, v] of kept) u.searchParams.append(k, v);
  return { cleanUrl: u.toString(), removed, removedCount: removed.length, keptCount: kept.length };
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-url-query-studio";
var TAB_KIND = "url-query-studio";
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
function LinkIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" })
  ] });
}
function UrlStudioPanel({ onClose }) {
  const [raw, setRaw] = (0, import_react.useState)("https://api.example.com:8443/v2/search?q=deepseek+harness&utm_source=newsletter&fbclid=xyz123&page=2#results");
  const [notice, setNotice] = (0, import_react.useState)("");
  const state = (0, import_react.useMemo)(() => {
    try {
      return { ok: true, parsed: parseUrlBreakdown(raw), cleaned: cleanTrackingUrl(raw, { sortParams: true }) };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }, [raw]);
  const applyClean = () => {
    if (!state.ok) return;
    setRaw(state.cleaned.cleanUrl);
    setNotice(`Removed ${state.cleaned.removedCount} tracker parameter(s) and sorted query.`);
  };
  const copyClean = async () => {
    if (!state.ok) return;
    try {
      await navigator.clipboard.writeText(state.cleaned.cleanUrl);
      setNotice("Copied cleaned URL.");
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "url-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "url-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "URL & Query Studio" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "url-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: applyClean, children: "Strip Trackers" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "url-primary", onClick: copyClean, children: "Copy Clean" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 3, value: raw, onChange: (e) => setRaw(e.target.value), spellCheck: false }),
    !state.ok ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "url-err", children: [
      "Invalid URL: ",
      state.error
    ] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "url-meta", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
          "Scheme: ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: state.parsed.protocol })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
          "Host: ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: state.parsed.hostname })
        ] }),
        state.parsed.port && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
          "Port: ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: state.parsed.port })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
          "Path: ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: state.parsed.pathname })
        ] }),
        state.parsed.hash && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
          "Hash: ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: state.parsed.hash })
        ] })
      ] }),
      state.parsed.warnings.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "url-warn", children: state.parsed.warnings.join(" \xB7 ") }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "url-list", children: !state.parsed.params.length ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "url-empty", children: "No query parameters." }) : state.parsed.params.map((kv, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: `url-item ${kv.isTracker ? "is-trk" : ""}`, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: kv.key }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "=" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { className: "url-val", children: kv.value }),
        kv.isTracker && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { className: "url-badge", children: "TRACKER" })
      ] }, i)) })
    ] }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "url-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "url-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "url-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(UrlStudioPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "url-tbtn", title: "URL Breakdown Inspector & Tracker Stripper", "aria-label": "URL Studio", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LinkIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".url-tbtn {\n  display: inline-flex; align-items: center; justify-content: center;\n  width: 28px; height: 28px; border: 0; border-radius: 6px;\n  background: transparent; color: inherit; cursor: pointer;\n}\n.url-tbtn:hover { background: rgba(128,128,128,.16); }\n.url-mask {\n  position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;\n  background: rgba(10,12,18,.56); backdrop-filter: blur(2px);\n}\n.url-modal {\n  width: min(720px, 94vw); max-height: 86vh; overflow: auto; border-radius: 12px;\n  background: var(--bg-primary, #14171f); color: var(--text-primary, #e7eaf0);\n  border: 1px solid rgba(148,163,184,.25); padding: 14px;\n}\n.url-panel { display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; }\n.url-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }\n.url-row { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }\n.url-panel textarea {\n  width: 100%; box-sizing: border-box; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n  font-size: 12px; padding: 8px; border-radius: 6px; border: 1px solid rgba(148,163,184,.28);\n  background: rgba(15,23,42,.38); color: inherit;\n}\n.url-panel button {\n  border: 1px solid rgba(148,163,184,.3); border-radius: 6px; padding: 3px 9px;\n  background: rgba(148,163,184,.12); color: inherit; cursor: pointer; font-size: 12px;\n}\n.url-panel button.url-primary { background: #2563eb; border-color: #2563eb; color: #fff; }\n.url-meta { display: flex; flex-wrap: wrap; gap: 10px; font-size: 12px; opacity: .9; }\n.url-err { color: #f87171; padding: 6px 8px; border-radius: 6px; background: rgba(239,68,68,.14); }\n.url-warn { color: #fbbf24; padding: 6px 8px; border-radius: 6px; background: rgba(245,158,11,.15); font-size: 11.5px; }\n.url-list { display: flex; flex-direction: column; gap: 4px; max-height: 250px; overflow: auto; }\n.url-item {\n  display: flex; align-items: center; gap: 8px; padding: 5px 8px; border-radius: 6px;\n  background: rgba(148,163,184,.08); font-size: 12px;\n}\n.url-item.is-trk { background: rgba(245,158,11,.14); border-left: 3px solid #f59e0b; }\n.url-val { word-break: break-all; }\n.url-badge { margin-left: auto; font-size: 10.5px; color: #fbbf24; }\n.url-empty { opacity: .7; font-size: 12px; }\n.url-notice { font-size: 11.5px; color: #38bdf8; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "url-query-studio: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "URL Studio",
      guide: [{ id: "url-query-studio", order: 57, title: () => "URL & Query Studio", description: () => "RFC 3986 URL inspector, UTM/tracker stripper & IDN/credential guard", icon: LinkIcon }]
    });
  }, "url-query-studio: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(UrlStudioPanel, {})
  )), "url-query-studio: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "url-query-studio-modal", order: 79, inject: () => ({ store }) },
    ModalHost
  )), "url-query-studio: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "url-query-studio-trigger", order: 44, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "url-query-studio: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

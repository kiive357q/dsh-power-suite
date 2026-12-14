window.__ModuleLoader__.load({id:"dsh-case-string-lab",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/case-core.mjs
function splitWords(input) {
  const s = String(input ?? "").trim();
  if (!s) return [];
  const spaced = s.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2").replace(/[^A-Za-z0-9]+/g, " ").trim();
  return spaced ? spaced.split(/\s+/).map((w) => w.toLowerCase()) : [];
}
var cap = (w) => w ? w[0].toUpperCase() + w.slice(1) : "";
function convertAllCases(input) {
  const words = splitWords(input);
  return {
    words,
    camelCase: words.map((w, i) => i === 0 ? w : cap(w)).join(""),
    PascalCase: words.map(cap).join(""),
    snake_case: words.join("_"),
    SCREAMING_SNAKE_CASE: words.join("_").toUpperCase(),
    "kebab-case": words.join("-"),
    "dot.case": words.join("."),
    "Title Case": words.map(cap).join(" "),
    "path/case": words.join("/")
  };
}
function transformLines(rawText, { trim = true, removeEmpty = true, dedupe = true, sort = "none", prefix = "", suffix = "" } = {}) {
  let lines = String(rawText ?? "").split(/\r?\n/);
  const originalCount = lines.length;
  if (trim) lines = lines.map((l) => l.trim());
  if (removeEmpty) lines = lines.filter(Boolean);
  if (dedupe) {
    const seen = /* @__PURE__ */ new Set();
    lines = lines.filter((l) => {
      if (seen.has(l)) return false;
      seen.add(l);
      return true;
    });
  }
  if (sort === "asc") lines = [...lines].sort((a, b) => a.localeCompare(b));
  else if (sort === "desc") lines = [...lines].sort((a, b) => b.localeCompare(a));
  else if (sort === "len") lines = [...lines].sort((a, b) => a.length - b.length || a.localeCompare(b));
  const out = lines.map((l) => `${prefix}${l}${suffix}`);
  return { originalCount, finalCount: out.length, removed: originalCount - out.length, output: out.join("\n") };
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-case-string-lab";
var TAB_KIND = "case-string-lab";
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
function TextCaseIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M4 18L9 6l5 12M6 14h6" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M16 14.5c0-1.4 1.1-2.5 2.5-2.5s2.5 1.1 2.5 2.5V18h-2.5a2.5 2.5 0 0 1 0-5" })
  ] });
}
function CaseStringPanel({ onClose }) {
  const [tab, setTab] = (0, import_react.useState)("case");
  const [ident, setIdent] = (0, import_react.useState)("HTTPResponseParserV2");
  const [linesText, setLinesText] = (0, import_react.useState)("beta\nalpha\nbeta\n  gamma  \n\nalpha");
  const [sort, setSort] = (0, import_react.useState)("asc");
  const [dedupe, setDedupe] = (0, import_react.useState)(true);
  const [notice, setNotice] = (0, import_react.useState)("");
  const cases = (0, import_react.useMemo)(() => convertAllCases(ident), [ident]);
  const lineRes = (0, import_react.useMemo)(() => transformLines(linesText, { sort, dedupe }), [linesText, sort, dedupe]);
  const copyVal = async (val, label) => {
    try {
      await navigator.clipboard.writeText(val);
      setNotice(`Copied ${label}.`);
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "cas-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "cas-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Case & String Lab" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "cas-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: tab === "case" ? "cas-primary" : "", onClick: () => setTab("case"), children: "Cases" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: tab === "lines" ? "cas-primary" : "", onClick: () => setTab("lines"), children: "Lines" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    tab === "case" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "text", value: ident, onChange: (e) => setIdent(e.target.value), placeholder: "Type any identifier...", spellCheck: false }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "cas-list", children: Object.entries(cases).filter(([k]) => k !== "words").map(([k, v]) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "cas-item", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: k }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: v }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: () => copyVal(v, k), children: "Copy" })
      ] }, k)) })
    ] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 5, value: linesText, onChange: (e) => setLinesText(e.target.value), spellCheck: false }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "cas-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", { value: sort, onChange: (e) => setSort(e.target.value), children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "none", children: "No Sort" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "asc", children: "Sort A\u2192Z" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "desc", children: "Sort Z\u2192A" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "len", children: "Sort Length" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { className: "cas-chk", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked: dedupe, onChange: (e) => setDedupe(e.target.checked) }),
          "Deduplicate"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "cas-meta", children: [
          lineRes.finalCount,
          " lines (removed ",
          lineRes.removed,
          ")"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "cas-primary", onClick: () => copyVal(lineRes.output, "cleaned lines"), children: "Copy" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "cas-pre", children: lineRes.output })
    ] }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "cas-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "cas-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "cas-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CaseStringPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "cas-tbtn", title: "Identifier Case Converter & Multiline Deduper", "aria-label": "Case Lab", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TextCaseIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = '.cas-tbtn {\n  display: inline-flex; align-items: center; justify-content: center;\n  width: 28px; height: 28px; border: 0; border-radius: 6px;\n  background: transparent; color: inherit; cursor: pointer;\n}\n.cas-tbtn:hover { background: rgba(128,128,128,.16); }\n.cas-mask {\n  position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;\n  background: rgba(10,12,18,.56); backdrop-filter: blur(2px);\n}\n.cas-modal {\n  width: min(680px, 94vw); max-height: 86vh; overflow: auto; border-radius: 12px;\n  background: var(--bg-primary, #14171f); color: var(--text-primary, #e7eaf0);\n  border: 1px solid rgba(148,163,184,.25); padding: 14px;\n}\n.cas-panel { display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; }\n.cas-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }\n.cas-row { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }\n.cas-chk { display: inline-flex; align-items: center; gap: 4px; font-size: 11.5px; }\n.cas-meta { font-size: 11.5px; opacity: .8; margin-left: auto; }\n.cas-panel input[type="text"], .cas-panel textarea, .cas-panel select {\n  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n  font-size: 12px; padding: 6px 8px; border-radius: 6px; border: 1px solid rgba(148,163,184,.28);\n  background: rgba(15,23,42,.38); color: inherit;\n}\n.cas-panel input[type="text"], .cas-panel textarea { width: 100%; box-sizing: border-box; }\n.cas-panel button {\n  border: 1px solid rgba(148,163,184,.3); border-radius: 6px; padding: 3px 9px;\n  background: rgba(148,163,184,.12); color: inherit; cursor: pointer; font-size: 12px;\n}\n.cas-panel button.cas-primary { background: #2563eb; border-color: #2563eb; color: #fff; }\n.cas-list { display: flex; flex-direction: column; gap: 4px; }\n.cas-item {\n  display: flex; align-items: center; gap: 8px; padding: 5px 8px; border-radius: 6px;\n  background: rgba(148,163,184,.08); font-size: 12px;\n}\n.cas-item span { min-width: 150px; opacity: .75; font-size: 11.5px; }\n.cas-item button { margin-left: auto; }\n.cas-pre {\n  margin: 0; padding: 8px 10px; border-radius: 8px; max-height: 240px; overflow: auto;\n  background: rgba(15,23,42,.5); border: 1px solid rgba(148,163,184,.2);\n  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.5px;\n}\n.cas-notice { font-size: 11.5px; color: #38bdf8; }\n';
    document.head.appendChild(style);
    return () => style.remove();
  }, "case-string-lab: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "Case Lab",
      guide: [{ id: "case-string-lab", order: 64, title: () => "Case & String Lab", description: () => "camel/Pascal/snake/kebab converter & multiline sort/dedupe tool", icon: TextCaseIcon }]
    });
  }, "case-string-lab: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CaseStringPanel, {})
  )), "case-string-lab: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "case-string-lab-modal", order: 86, inject: () => ({ store }) },
    ModalHost
  )), "case-string-lab: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "case-string-lab-trigger", order: 37, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "case-string-lab: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

window.__ModuleLoader__.load({id:"dsh-json-lines-studio",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/jsonl-core.mjs
function analyzeJsonl(rawText) {
  const lines = String(rawText ?? "").split(/\r?\n/);
  const records = [];
  const errors = [];
  const keyFreq = {};
  let sftCount = 0;
  const roleCounts = {};
  let totalChars = 0;
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;
    try {
      const obj = JSON.parse(trimmed);
      records.push(obj);
      totalChars += trimmed.length;
      if (obj && typeof obj === "object" && !Array.isArray(obj)) {
        for (const k of Object.keys(obj)) keyFreq[k] = (keyFreq[k] ?? 0) + 1;
        if (Array.isArray(obj.messages)) {
          sftCount++;
          for (const msg of obj.messages) {
            if (msg && typeof msg.role === "string") {
              roleCounts[msg.role] = (roleCounts[msg.role] ?? 0) + 1;
            }
          }
        }
      }
    } catch (e) {
      errors.push({ line: i + 1, error: e.message });
    }
  }
  const topKeys = Object.entries(keyFreq).sort((a, b) => b[1] - a[1]).map(([key, count]) => ({ key, count }));
  return {
    valid: errors.length === 0 && records.length > 0,
    recordCount: records.length,
    errorCount: errors.length,
    errors,
    topKeys,
    sftRecords: sftCount,
    roleCounts,
    approxTokens: Math.ceil(totalChars / 3.6),
    records
  };
}
function jsonlToJsonArray(rawText) {
  const r = analyzeJsonl(rawText);
  return JSON.stringify(r.records, null, 2);
}
function extractFieldValues(records, fieldPath) {
  const segs = String(fieldPath ?? "").split(".").filter(Boolean);
  if (!segs.length) return [];
  return records.map((rec) => {
    let cur = rec;
    for (const s of segs) {
      if (cur === null || cur === void 0) return void 0;
      cur = cur[s];
    }
    return cur;
  });
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-json-lines-studio";
var TAB_KIND = "json-lines-studio";
var inject = ["slots"];
var SAMPLE_JSONL = `{"id":"s1","messages":[{"role":"user","content":"Explain ACID"},{"role":"assistant","content":"Atomicity, Consistency, Isolation, Durability."}]}
{"id":"s2","messages":[{"role":"user","content":"2+2?"},{"role":"assistant","content":"4"}]}`;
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
function StreamIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "4", y1: "6", x2: "20", y2: "6" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "4", y1: "12", x2: "16", y2: "12" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "4", y1: "18", x2: "18", y2: "18" })
  ] });
}
function JsonlPanel({ onClose }) {
  const [text, setText] = (0, import_react.useState)(SAMPLE_JSONL);
  const [field, setField] = (0, import_react.useState)("id");
  const [notice, setNotice] = (0, import_react.useState)("");
  const analysis = (0, import_react.useMemo)(() => analyzeJsonl(text), [text]);
  const extracted = (0, import_react.useMemo)(() => extractFieldValues(analysis.records, field), [analysis.records, field]);
  const copyArray = async () => {
    try {
      await navigator.clipboard.writeText(jsonlToJsonArray(text));
      setNotice(`Copied JSON array (${analysis.recordCount} records).`);
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "jnl-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "jnl-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "JSONL / SFT Studio" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "jnl-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "jnl-primary", onClick: copyArray, children: "Copy JSON Array" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 6, value: text, onChange: (e) => setText(e.target.value), spellCheck: false }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "jnl-stats", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: analysis.valid ? "jnl-ok" : "jnl-err", children: analysis.valid ? "VALID JSONL" : `${analysis.errorCount} Error(s)` }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
        "Records: ",
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: analysis.recordCount })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
        "~Tokens: ",
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: analysis.approxTokens })
      ] }),
      analysis.sftRecords > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
        "SFT Chats: ",
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: analysis.sftRecords })
      ] })
    ] }),
    analysis.errors.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "jnl-errbox", children: analysis.errors.slice(0, 5).map((e) => `L${e.line}: ${e.error}`).join(" \xB7 ") }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "jnl-row", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "text", value: field, onChange: (e) => setField(e.target.value), placeholder: "Extract dot field (e.g. id or messages.0.role)" }) }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "jnl-pre", children: JSON.stringify(extracted.slice(0, 30), null, 2) }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "jnl-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "jnl-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "jnl-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(JsonlPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "jnl-tbtn", title: "Offline JSONL / NDJSON & SFT Dataset Studio", "aria-label": "JSONL Studio", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StreamIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".jnl-tbtn {\n  display: inline-flex; align-items: center; justify-content: center;\n  width: 28px; height: 28px; border: 0; border-radius: 6px;\n  background: transparent; color: inherit; cursor: pointer;\n}\n.jnl-tbtn:hover { background: rgba(128,128,128,.16); }\n.jnl-mask {\n  position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;\n  background: rgba(10,12,18,.56); backdrop-filter: blur(2px);\n}\n.jnl-modal {\n  width: min(740px, 94vw); max-height: 86vh; overflow: auto; border-radius: 12px;\n  background: var(--bg-primary, #14171f); color: var(--text-primary, #e7eaf0);\n  border: 1px solid rgba(148,163,184,.25); padding: 14px;\n}\n.jnl-panel { display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; }\n.jnl-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }\n.jnl-row { display: flex; align-items: center; gap: 6px; }\n.jnl-panel input, .jnl-panel textarea {\n  width: 100%; box-sizing: border-box; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n  font-size: 12px; padding: 7px 8px; border-radius: 6px; border: 1px solid rgba(148,163,184,.28);\n  background: rgba(15,23,42,.38); color: inherit;\n}\n.jnl-panel button {\n  border: 1px solid rgba(148,163,184,.3); border-radius: 6px; padding: 3px 9px;\n  background: rgba(148,163,184,.12); color: inherit; cursor: pointer; font-size: 12px;\n}\n.jnl-panel button.jnl-primary { background: #2563eb; border-color: #2563eb; color: #fff; }\n.jnl-stats { display: flex; flex-wrap: wrap; gap: 10px; font-size: 12px; }\n.jnl-ok { color: #22c55e; font-weight: 700; }\n.jnl-err { color: #f87171; font-weight: 700; }\n.jnl-errbox { padding: 6px 8px; border-radius: 6px; background: rgba(239,68,68,.14); color: #fca5a5; font-size: 11.5px; }\n.jnl-pre {\n  margin: 0; padding: 9px; border-radius: 8px; max-height: 220px; overflow: auto;\n  background: rgba(15,23,42,.5); border: 1px solid rgba(148,163,184,.2);\n  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.5px;\n}\n.jnl-notice { font-size: 11.5px; color: #38bdf8; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "json-lines-studio: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "JSONL Studio",
      guide: [{ id: "json-lines-studio", order: 70, title: () => "JSONL / SFT Studio", description: () => "NDJSON/JSONL validator, LLM SFT chat dataset auditor & array converter", icon: StreamIcon }]
    });
  }, "json-lines-studio: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(JsonlPanel, {})
  )), "json-lines-studio: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "json-lines-studio-modal", order: 92, inject: () => ({ store }) },
    ModalHost
  )), "json-lines-studio: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "json-lines-studio-trigger", order: 31, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "json-lines-studio: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

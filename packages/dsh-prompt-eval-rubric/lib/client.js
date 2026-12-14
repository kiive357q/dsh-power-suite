window.__ModuleLoader__.load({id:"dsh-prompt-eval-rubric",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/eval-core.mjs
function tryExtractJson(text) {
  const trimmed = String(text ?? "").trim();
  try {
    return { ok: true, value: JSON.parse(trimmed) };
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced) {
      try {
        return { ok: true, value: JSON.parse(fenced[1].trim()) };
      } catch (e) {
        return { ok: false, error: e.message };
      }
    }
    return { ok: false, error: "Output is not valid JSON" };
  }
}
function evaluateRubric(outputText, rules) {
  const text = String(outputText ?? "");
  const list = Array.isArray(rules) ? rules : [];
  const lower = text.toLowerCase();
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const jsonParsed = tryExtractJson(text);
  let totalWeight = 0;
  let earnedWeight = 0;
  const results = [];
  for (let i = 0; i < list.length; i++) {
    const rule = list[i] || {};
    const type = String(rule.type || "").toLowerCase();
    const weight = Math.max(0, Number(rule.weight ?? 1));
    const label = rule.label || `${type}:${rule.value ?? ""}`;
    totalWeight += weight;
    let pass = false;
    let detail = "";
    if (type === "contains") {
      const needle = String(rule.value ?? "");
      pass = lower.includes(needle.toLowerCase());
      detail = pass ? `Found "${needle}"` : `Missing "${needle}"`;
    } else if (type === "not_contains") {
      const needle = String(rule.value ?? "");
      pass = !lower.includes(needle.toLowerCase());
      detail = pass ? `Clean (no "${needle}")` : `Forbidden phrase found: "${needle}"`;
    } else if (type === "regex") {
      try {
        const re = new RegExp(String(rule.value ?? ""), rule.flags || "i");
        pass = re.test(text);
        detail = pass ? `Matched /${rule.value}/` : `Did not match /${rule.value}/`;
      } catch (e) {
        pass = false;
        detail = `Invalid regex: ${e.message}`;
      }
    } else if (type === "valid_json") {
      pass = jsonParsed.ok;
      detail = pass ? "Valid JSON payload" : jsonParsed.error;
    } else if (type === "json_keys") {
      const reqKeys = Array.isArray(rule.value) ? rule.value : String(rule.value ?? "").split(",").map((s) => s.trim()).filter(Boolean);
      if (!jsonParsed.ok || !jsonParsed.value || typeof jsonParsed.value !== "object" || Array.isArray(jsonParsed.value)) {
        pass = false;
        detail = "Not a JSON object";
      } else {
        const missing = reqKeys.filter((k) => !Object.prototype.hasOwnProperty.call(jsonParsed.value, k));
        pass = missing.length === 0;
        detail = pass ? `All ${reqKeys.length} key(s) present` : `Missing key(s): ${missing.join(", ")}`;
      }
    } else if (type === "max_chars") {
      const lim = Number(rule.value) || 0;
      pass = text.length <= lim;
      detail = `${text.length} / ${lim} chars`;
    } else if (type === "min_chars") {
      const lim = Number(rule.value) || 0;
      pass = text.length >= lim;
      detail = `${text.length} chars (min ${lim})`;
    } else if (type === "max_words") {
      const lim = Number(rule.value) || 0;
      pass = words <= lim;
      detail = `${words} / ${lim} words`;
    } else if (type === "has_code_block") {
      pass = /```[\s\S]*?```/.test(text);
      detail = pass ? "Contains fenced code block" : "No fenced code block found";
    } else {
      detail = `Unknown assertion type "${type}"`;
    }
    if (pass) earnedWeight += weight;
    results.push({ index: i + 1, label, type, weight, pass, detail });
  }
  const scorePct = totalWeight === 0 ? 100 : Math.round(earnedWeight / totalWeight * 1e3) / 10;
  const passedCount = results.filter((r) => r.pass).length;
  const mdLines = [
    `### Eval Scorecard: **${scorePct}%** (${passedCount}/${results.length} passed, ${earnedWeight}/${totalWeight} pts)`,
    "",
    "| # | Check | Status | Weight | Detail |",
    "| --- | --- | --- | --- | --- |",
    ...results.map((r) => `| ${r.index} | ${r.label} | ${r.pass ? "PASS" : "FAIL"} | ${r.weight} | ${r.detail} |`)
  ];
  return {
    scorePct,
    earnedWeight,
    totalWeight,
    passedCount,
    totalChecks: results.length,
    allPassed: passedCount === results.length,
    results,
    markdown: mdLines.join("\n")
  };
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-prompt-eval-rubric";
var TAB_KIND = "prompt-eval-rubric";
var inject = ["slots"];
var SAMPLE_RUBRIC = JSON.stringify([
  { label: "Valid JSON output", type: "valid_json", weight: 30 },
  { label: "Required schema keys", type: "json_keys", value: ["status", "summary", "actions"], weight: 30 },
  { label: "No AI boilerplate", type: "not_contains", value: "as an ai language model", weight: 20 },
  { label: "Concise (<500 chars)", type: "max_chars", value: 500, weight: 20 }
], null, 2);
var SAMPLE_OUTPUT = `{
  "status": "ok",
  "summary": "Latency stabilized at 18ms after enabling connection pooling.",
  "actions": ["keep pool_size=16", "monitor p99"]
}`;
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
function CheckListIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M9 11l3 3L22 4" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" })
  ] });
}
function PromptEvalPanel({ onClose }) {
  const [rubricJson, setRubricJson] = (0, import_react.useState)(SAMPLE_RUBRIC);
  const [output, setOutput] = (0, import_react.useState)(SAMPLE_OUTPUT);
  const [notice, setNotice] = (0, import_react.useState)("");
  const report = (0, import_react.useMemo)(() => {
    try {
      return { ok: true, data: evaluateRubric(output, JSON.parse(rubricJson)) };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }, [rubricJson, output]);
  const copyMd = async () => {
    if (!report.ok) return;
    try {
      await navigator.clipboard.writeText(report.data.markdown);
      setNotice("Copied Markdown scorecard.");
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "evl-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "evl-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Prompt Eval Rubric" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "evl-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "evl-primary", onClick: copyMd, children: "Copy Markdown" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "evl-grid2", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 7, value: rubricJson, onChange: (e) => setRubricJson(e.target.value), spellCheck: false }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 7, value: output, onChange: (e) => setOutput(e.target.value), spellCheck: false })
    ] }),
    !report.ok ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "evl-err", children: [
      "Rubric JSON error: ",
      report.error
    ] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "evl-score", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("strong", { children: [
          "Score: ",
          report.data.scorePct,
          "%"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
          report.data.passedCount,
          "/",
          report.data.totalChecks,
          " checks passed (",
          report.data.earnedWeight,
          "/",
          report.data.totalWeight,
          " pts)"
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "evl-list", children: report.data.results.map((r) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: `evl-item ${r.pass ? "is-ok" : "is-fail"}`, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: r.pass ? "PASS" : "FAIL" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: r.label }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("small", { children: [
          r.detail,
          " (",
          r.weight,
          "pt)"
        ] })
      ] }, r.index)) })
    ] }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "evl-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "evl-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "evl-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PromptEvalPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "evl-tbtn", title: "Offline Deterministic LLM Output Eval Rubric", "aria-label": "Prompt Eval", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CheckListIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".evl-tbtn {\n  display: inline-flex; align-items: center; justify-content: center;\n  width: 28px; height: 28px; border: 0; border-radius: 6px;\n  background: transparent; color: inherit; cursor: pointer;\n}\n.evl-tbtn:hover { background: rgba(128,128,128,.16); }\n.evl-mask {\n  position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;\n  background: rgba(10,12,18,.56); backdrop-filter: blur(2px);\n}\n.evl-modal {\n  width: min(760px, 94vw); max-height: 86vh; overflow: auto; border-radius: 12px;\n  background: var(--bg-primary, #14171f); color: var(--text-primary, #e7eaf0);\n  border: 1px solid rgba(148,163,184,.25); padding: 14px;\n}\n.evl-panel { display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; }\n.evl-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }\n.evl-row { display: flex; align-items: center; gap: 6px; }\n.evl-grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }\n.evl-panel textarea {\n  width: 100%; box-sizing: border-box; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n  font-size: 11.5px; padding: 8px; border-radius: 6px; border: 1px solid rgba(148,163,184,.28);\n  background: rgba(15,23,42,.38); color: inherit;\n}\n.evl-panel button {\n  border: 1px solid rgba(148,163,184,.3); border-radius: 6px; padding: 3px 9px;\n  background: rgba(148,163,184,.12); color: inherit; cursor: pointer; font-size: 12px;\n}\n.evl-panel button.evl-primary { background: #2563eb; border-color: #2563eb; color: #fff; }\n.evl-score { display: flex; align-items: center; gap: 12px; font-size: 12.5px; }\n.evl-err { color: #f87171; padding: 6px 8px; border-radius: 6px; background: rgba(239,68,68,.14); }\n.evl-list { display: flex; flex-direction: column; gap: 5px; }\n.evl-item {\n  display: flex; align-items: center; flex-wrap: wrap; gap: 8px; padding: 6px 8px;\n  border-radius: 6px; background: rgba(148,163,184,.08); font-size: 12px;\n}\n.evl-item.is-ok { border-left: 3px solid #22c55e; background: rgba(34,197,94,.12); }\n.evl-item.is-fail { border-left: 3px solid #ef4444; background: rgba(239,68,68,.12); }\n.evl-item small { margin-left: auto; opacity: .82; font-size: 11px; }\n.evl-notice { font-size: 11.5px; color: #38bdf8; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "prompt-eval-rubric: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "Prompt Eval",
      guide: [{ id: "prompt-eval-rubric", order: 69, title: () => "Prompt Eval Rubric", description: () => "Deterministic weighted assertions & Markdown scorecard for LLM outputs", icon: CheckListIcon }]
    });
  }, "prompt-eval-rubric: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PromptEvalPanel, {})
  )), "prompt-eval-rubric: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "prompt-eval-rubric-modal", order: 91, inject: () => ({ store }) },
    ModalHost
  )), "prompt-eval-rubric: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "prompt-eval-rubric-trigger", order: 32, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "prompt-eval-rubric: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

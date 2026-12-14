window.__ModuleLoader__.load({id:"dsh-github-actions-linter",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/gha-core.mjs
var UNTRUSTED_EXPR_RE = /\$\{\{\s*github\.event\.(?:issue\.title|issue\.body|pull_request\.title|pull_request\.body|pull_request\.head\.ref|comment\.body|review\.body|head_commit\.message)\s*\}\}/i;
function auditWorkflowYaml(rawYaml) {
  const src = String(rawYaml ?? "");
  const lines = src.split(/\r?\n/);
  const findings = [];
  const actions = [];
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    const lineNo = i + 1;
    if (UNTRUSTED_EXPR_RE.test(ln)) {
      findings.push({
        severity: "error",
        rule: "GHA_SCRIPT_INJECTION",
        line: lineNo,
        message: "Untrusted GitHub event field interpolated directly via ${{ ... }} (pass through env: variable instead)."
      });
    }
    if (/::(?:set-output|save-state)\b/.test(ln)) {
      findings.push({
        severity: "warn",
        rule: "GHA_DEPRECATED_CMD",
        line: lineNo,
        message: "Deprecated ::set-output / ::save-state command (use $GITHUB_OUTPUT / $GITHUB_STATE)."
      });
    }
    const usesMatch = /^\s*-?\s*uses\s*:\s*["']?([^"'\s#]+)["']?/.exec(ln);
    if (usesMatch) {
      const ref = usesMatch[1];
      if (!ref.startsWith("./") && !ref.startsWith("docker://")) {
        actions.push({ ref, line: lineNo });
        const at = ref.lastIndexOf("@");
        const tag = at >= 0 ? ref.slice(at + 1) : "";
        if (!/^[0-9a-f]{40}$/i.test(tag)) {
          findings.push({
            severity: "warn",
            rule: "GHA_UNPINNED_ACTION",
            line: lineNo,
            message: `Action "${ref}" is not pinned to a full 40-char commit SHA.`
          });
        }
      }
    }
  }
  if (/\bpull_request_target\b/.test(src) && /github\.event\.pull_request\.head\.(?:sha|ref)/.test(src)) {
    findings.push({
      severity: "error",
      rule: "GHA_PWN_REQUEST",
      line: null,
      message: "pull_request_target checks out untrusted PR head ref (critical pwn-request privilege escalation risk)."
    });
  }
  if (/^\s*permissions\s*:\s*write-all\b/m.test(src)) {
    findings.push({
      severity: "error",
      rule: "GHA_WRITE_ALL",
      line: null,
      message: "Workflow grants permissions: write-all to GITHUB_TOKEN (violates least privilege)."
    });
  } else if (!/^\s*permissions\s*:/m.test(src)) {
    findings.push({
      severity: "warn",
      rule: "GHA_NO_PERMISSIONS",
      line: null,
      message: "Missing explicit top-level permissions: block (recommended: permissions: { contents: read })."
    });
  }
  if (!/^\s*timeout-minutes\s*:/m.test(src)) {
    findings.push({
      severity: "warn",
      rule: "GHA_NO_TIMEOUT",
      line: null,
      message: "Jobs omit timeout-minutes (defaults to 360 minutes; set explicit limit to stop runaway runners)."
    });
  }
  if (!/^\s*concurrency\s*:/m.test(src)) {
    findings.push({
      severity: "info",
      rule: "GHA_NO_CONCURRENCY",
      line: null,
      message: "Consider adding concurrency: with cancel-in-progress: true for PR runs."
    });
  }
  let score = 100;
  for (const f of findings) {
    if (f.severity === "error") score -= 26;
    else if (f.severity === "warn") score -= 10;
    else score -= 4;
  }
  score = Math.max(0, score);
  const grade = score >= 90 ? "A" : score >= 75 ? "B" : score >= 60 ? "C" : score >= 40 ? "D" : "F";
  return {
    score,
    grade,
    actionCount: actions.length,
    findings,
    counts: {
      error: findings.filter((f) => f.severity === "error").length,
      warn: findings.filter((f) => f.severity === "warn").length,
      info: findings.filter((f) => f.severity === "info").length
    }
  };
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-github-actions-linter";
var TAB_KIND = "github-actions-linter";
var inject = ["slots"];
var SAMPLE_WF = `name: CI
on: [pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: echo "Title: \${{ github.event.pull_request.title }}"`;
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
function WorkflowIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "6", cy: "6", r: "2.5" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "18", cy: "6", r: "2.5" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "12", cy: "18", r: "2.5" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M8.5 6h7M7.5 8.2L10.8 15.8M16.5 8.2L13.2 15.8" })
  ] });
}
function GhaAuditPanel({ onClose }) {
  const [yaml, setYaml] = (0, import_react.useState)(SAMPLE_WF);
  const res = (0, import_react.useMemo)(() => auditWorkflowYaml(yaml), [yaml]);
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "gha-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "gha-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Actions Workflow Auditor" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "gha-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "gha-badge", children: [
          "Grade ",
          res.grade,
          " (",
          res.score,
          "/100)"
        ] }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 9, value: yaml, onChange: (e) => setYaml(e.target.value), spellCheck: false }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "gha-list", children: !res.findings.length ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "gha-ok", children: "All GitHub Actions supply-chain and reliability checks passed." }) : res.findings.map((f, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: `gha-item sev-${f.severity}`, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: f.severity.toUpperCase() }),
      " ",
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: f.rule }),
      f.line ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
        "L",
        f.line
      ] }) : null,
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: f.message })
    ] }, i)) })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "gha-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "gha-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(GhaAuditPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "gha-tbtn", title: "Offline GitHub Actions Security & Supply-Chain Linter", "aria-label": "Actions Linter", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(WorkflowIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".gha-tbtn {\n  display: inline-flex; align-items: center; justify-content: center;\n  width: 28px; height: 28px; border: 0; border-radius: 6px;\n  background: transparent; color: inherit; cursor: pointer;\n}\n.gha-tbtn:hover { background: rgba(128,128,128,.16); }\n.gha-mask {\n  position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;\n  background: rgba(10,12,18,.56); backdrop-filter: blur(2px);\n}\n.gha-modal {\n  width: min(740px, 94vw); max-height: 86vh; overflow: auto; border-radius: 12px;\n  background: var(--bg-primary, #14171f); color: var(--text-primary, #e7eaf0);\n  border: 1px solid rgba(148,163,184,.25); padding: 14px;\n}\n.gha-panel { display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; }\n.gha-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }\n.gha-row { display: flex; align-items: center; gap: 8px; }\n.gha-badge { padding: 2px 8px; border-radius: 99px; background: rgba(56,189,248,.16); color: #7dd3fc; font-weight: 700; font-size: 11.5px; }\n.gha-panel textarea {\n  width: 100%; box-sizing: border-box; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n  font-size: 12px; padding: 8px; border-radius: 6px; border: 1px solid rgba(148,163,184,.28);\n  background: rgba(15,23,42,.38); color: inherit;\n}\n.gha-panel button {\n  border: 1px solid rgba(148,163,184,.3); border-radius: 6px; padding: 3px 9px;\n  background: rgba(148,163,184,.12); color: inherit; cursor: pointer; font-size: 12px;\n}\n.gha-list { display: flex; flex-direction: column; gap: 5px; max-height: 260px; overflow: auto; }\n.gha-item { display: flex; flex-wrap: wrap; gap: 6px; padding: 5px 8px; border-radius: 6px; background: rgba(148,163,184,.08); font-size: 12px; }\n.gha-item.sev-error { border-left: 3px solid #ef4444; background: rgba(239,68,68,.12); }\n.gha-item.sev-warn { border-left: 3px solid #f59e0b; background: rgba(245,158,11,.12); }\n.gha-item.sev-info { border-left: 3px solid #38bdf8; }\n.gha-ok { padding: 8px; border-radius: 6px; background: rgba(34,197,94,.14); color: #86efac; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "github-actions-linter: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "Actions Audit",
      guide: [{ id: "github-actions-linter", order: 72, title: () => "Actions Workflow Auditor", description: () => "Script injection, pwn-request, SHA pinning & permissions static auditor", icon: WorkflowIcon }]
    });
  }, "github-actions-linter: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(GhaAuditPanel, {})
  )), "github-actions-linter: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "github-actions-linter-modal", order: 94, inject: () => ({ store }) },
    ModalHost
  )), "github-actions-linter: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "github-actions-linter-trigger", order: 29, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "github-actions-linter: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

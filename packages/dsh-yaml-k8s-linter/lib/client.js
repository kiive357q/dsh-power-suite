window.__ModuleLoader__.load({id:"dsh-yaml-k8s-linter",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/k8s-core.mjs
var WORKLOAD_KINDS = /* @__PURE__ */ new Set(["Deployment", "StatefulSet", "DaemonSet", "Pod", "Job", "CronJob", "ReplicaSet"]);
function lintYamlSyntax(rawText) {
  const issues = [];
  const lines = String(rawText ?? "").split(/\r?\n/);
  const blockStack = [{ indent: -1, keys: /* @__PURE__ */ new Set() }];
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    const lineNo = i + 1;
    if (/^\s*#/.test(ln) || !ln.trim()) continue;
    if (/^---\s*$/.test(ln) || /^\.\.\.\s*$/.test(ln)) {
      blockStack.length = 1;
      blockStack[0].keys = /* @__PURE__ */ new Set();
      continue;
    }
    if (/^\s*\t/.test(ln)) {
      issues.push({ severity: "error", rule: "YAML_TAB_INDENT", line: lineNo, message: "Tab indentation is forbidden in YAML; use spaces." });
    }
    const leading = ln.match(/^ */)[0].length;
    const trimmed = ln.trim();
    if (trimmed.startsWith("- ")) {
      while (blockStack.length > 1 && blockStack[blockStack.length - 1].indent >= leading) {
        blockStack.pop();
      }
      blockStack.push({ indent: leading + 1, keys: /* @__PURE__ */ new Set() });
      continue;
    }
    const keyMatch = /^([A-Za-z0-9_.-]+)\s*:/.exec(trimmed);
    if (keyMatch) {
      const key = keyMatch[1];
      while (blockStack.length > 1 && blockStack[blockStack.length - 1].indent > leading) {
        blockStack.pop();
      }
      if (blockStack[blockStack.length - 1].indent < leading) {
        blockStack.push({ indent: leading, keys: /* @__PURE__ */ new Set() });
      }
      const cur = blockStack[blockStack.length - 1];
      if (cur.keys.has(key)) {
        issues.push({ severity: "error", rule: "YAML_DUP_KEY", line: lineNo, message: `Duplicate mapping key "${key}" in the same YAML block.` });
      }
      cur.keys.add(key);
    }
  }
  return issues;
}
function auditK8sDocument(docText, docIndex) {
  const kind = (docText.match(/^\s*kind\s*:\s*["']?([A-Za-z0-9_-]+)["']?/m) || [])[1] || null;
  const apiVersion = (docText.match(/^\s*apiVersion\s*:\s*["']?([^\s#"']+)["']?/m) || [])[1] || null;
  const name = (docText.match(/^\s*name\s*:\s*["']?([^\s#"']+)["']?/m) || [])[1] || `doc-${docIndex + 1}`;
  const findings = [];
  if (!kind || !apiVersion) return { kind, apiVersion, name, findings, isK8s: false };
  if (!/^\s*namespace\s*:/m.test(docText) && !["Namespace", "ClusterRole", "ClusterRoleBinding", "PersistentVolume"].includes(kind)) {
    findings.push({ severity: "info", rule: "K8S_NO_NAMESPACE", message: `${kind}/${name}: metadata.namespace is omitted (defaults to "default").` });
  }
  if (WORKLOAD_KINDS.has(kind)) {
    const images = [...docText.matchAll(/^\s*-?\s*image\s*:\s*["']?([^\s#"']+)["']?/gm)].map((m) => m[1]);
    for (const img of images) {
      if (/:latest$/i.test(img) || !img.includes(":") && !img.includes("@sha256:")) {
        findings.push({ severity: "warn", rule: "K8S_MUTABLE_IMAGE", message: `Container image "${img}" uses :latest or omits an explicit tag/digest.` });
      }
    }
    if (!/\bresources\s*:/m.test(docText) || !/\blimits\s*:/m.test(docText) || !/\brequests\s*:/m.test(docText)) {
      findings.push({ severity: "warn", rule: "K8S_NO_RESOURCES", message: "Missing container resources.requests / resources.limits (OOM/noisy-neighbor risk)." });
    }
    if (/\bprivileged\s*:\s*true\b/i.test(docText)) {
      findings.push({ severity: "error", rule: "K8S_PRIVILEGED", message: "Container sets securityContext.privileged: true." });
    }
    if (/\bhostNetwork\s*:\s*true\b/i.test(docText) || /\bhostPID\s*:\s*true\b/i.test(docText)) {
      findings.push({ severity: "error", rule: "K8S_HOST_NS", message: "Pod shares hostNetwork or hostPID namespace." });
    }
    if (!/\brunAsNonRoot\s*:\s*true\b/i.test(docText)) {
      findings.push({ severity: "warn", rule: "K8S_RUN_AS_ROOT", message: "Missing securityContext.runAsNonRoot: true." });
    }
    if (!/\breadOnlyRootFilesystem\s*:\s*true\b/i.test(docText)) {
      findings.push({ severity: "info", rule: "K8S_WRITABLE_ROOTFS", message: "Consider setting securityContext.readOnlyRootFilesystem: true." });
    }
    if (!/\breadinessProbe\s*:/m.test(docText) || !/\blivenessProbe\s*:/m.test(docText)) {
      findings.push({ severity: "warn", rule: "K8S_NO_PROBES", message: "Missing readinessProbe or livenessProbe for workload health management." });
    }
    if (/name\s*:\s*["']?[A-Z0-9_]*(?:PASSWORD|SECRET|TOKEN|API_KEY)["']?\s*\n\s*value\s*:/m.test(docText)) {
      findings.push({ severity: "error", rule: "K8S_PLAINTEXT_SECRET", message: 'Sensitive env var uses plaintext "value:" instead of "valueFrom.secretKeyRef".' });
    }
  }
  return { kind, apiVersion, name, findings, isK8s: true };
}
function auditYamlK8s(rawText) {
  const syntaxIssues = lintYamlSyntax(rawText);
  const docs = String(rawText ?? "").split(/^---\s*$/m).filter((d) => d.trim());
  const resources = docs.map((d, idx) => auditK8sDocument(d, idx));
  const k8sIssues = resources.flatMap((r) => r.findings);
  const allFindings = [...syntaxIssues, ...k8sIssues];
  let score = 100;
  for (const f of allFindings) {
    if (f.severity === "error") score -= 22;
    else if (f.severity === "warn") score -= 10;
    else score -= 4;
  }
  score = Math.max(0, score);
  const grade = score >= 90 ? "A" : score >= 75 ? "B" : score >= 60 ? "C" : score >= 40 ? "D" : "F";
  return {
    score,
    grade,
    docCount: docs.length,
    resources: resources.filter((r) => r.isK8s).map(({ kind, apiVersion, name }) => ({ kind, apiVersion, name })),
    findings: allFindings,
    counts: {
      error: allFindings.filter((f) => f.severity === "error").length,
      warn: allFindings.filter((f) => f.severity === "warn").length,
      info: allFindings.filter((f) => f.severity === "info").length
    }
  };
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-yaml-k8s-linter";
var TAB_KIND = "yaml-k8s-linter";
var inject = ["slots"];
var SAMPLE_K8S = `apiVersion: apps/v1
kind: Deployment
metadata:
  name: api-gateway
spec:
  replicas: 2
  template:
    spec:
      containers:
        - name: web
          image: nginx:latest
          env:
            - name: DB_PASSWORD
              value: hardcoded-demo`;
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
function HelmIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polygon", { points: "12 2 20 6.5 20 17.5 12 22 4 17.5 4 6.5" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "12", cy: "12", r: "3" })
  ] });
}
function K8sAuditPanel({ onClose }) {
  const [yaml, setYaml] = (0, import_react.useState)(SAMPLE_K8S);
  const res = (0, import_react.useMemo)(() => auditYamlK8s(yaml), [yaml]);
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "k8s-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "k8s-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "YAML & K8s Linter" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "k8s-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: `k8s-grade g-${res.grade.toLowerCase()}`, children: [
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
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "k8s-stats", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
        "Docs: ",
        res.docCount
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
        "Resources: ",
        res.resources.map((r) => `${r.kind}/${r.name}`).join(", ") || "generic YAML"
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
        "Errors: ",
        res.counts.error,
        " \xB7 Warns: ",
        res.counts.warn
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "k8s-list", children: !res.findings.length ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "k8s-ok", children: "No syntax or Kubernetes hardening issues found." }) : res.findings.map((f, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: `k8s-item sev-${f.severity}`, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: f.severity.toUpperCase() }),
      " ",
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: f.rule }),
      f.line ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "k8s-ln", children: [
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
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "k8s-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "k8s-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(K8sAuditPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "k8s-tbtn", title: "Offline YAML & Kubernetes Manifest Auditor", "aria-label": "K8s Linter", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(HelmIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".k8s-tbtn {\n  display: inline-flex; align-items: center; justify-content: center;\n  width: 28px; height: 28px; border: 0; border-radius: 6px;\n  background: transparent; color: inherit; cursor: pointer;\n}\n.k8s-tbtn:hover { background: rgba(128,128,128,.16); }\n.k8s-mask {\n  position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;\n  background: rgba(10,12,18,.56); backdrop-filter: blur(2px);\n}\n.k8s-modal {\n  width: min(740px, 94vw); max-height: 86vh; overflow: auto; border-radius: 12px;\n  background: var(--bg-primary, #14171f); color: var(--text-primary, #e7eaf0);\n  border: 1px solid rgba(148,163,184,.25); padding: 14px;\n}\n.k8s-panel { display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; }\n.k8s-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }\n.k8s-row { display: flex; align-items: center; gap: 8px; }\n.k8s-grade { padding: 2px 8px; border-radius: 99px; font-size: 11.5px; font-weight: 700; }\n.k8s-grade.g-a { background: rgba(34,197,94,.2); color: #86efac; }\n.k8s-grade.g-b, .k8s-grade.g-c { background: rgba(245,158,11,.2); color: #fde68a; }\n.k8s-grade.g-d, .k8s-grade.g-f { background: rgba(239,68,68,.2); color: #fca5a5; }\n.k8s-panel textarea {\n  width: 100%; box-sizing: border-box; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n  font-size: 12px; padding: 8px; border-radius: 6px; border: 1px solid rgba(148,163,184,.28);\n  background: rgba(15,23,42,.38); color: inherit; resize: vertical;\n}\n.k8s-panel button {\n  border: 1px solid rgba(148,163,184,.3); border-radius: 6px; padding: 3px 9px;\n  background: rgba(148,163,184,.12); color: inherit; cursor: pointer; font-size: 12px;\n}\n.k8s-stats { display: flex; flex-wrap: wrap; gap: 10px; font-size: 12px; opacity: .88; }\n.k8s-list { display: flex; flex-direction: column; gap: 5px; max-height: 260px; overflow: auto; }\n.k8s-item {\n  display: flex; flex-wrap: wrap; gap: 6px; align-items: baseline;\n  padding: 5px 8px; border-radius: 6px; font-size: 12px; background: rgba(148,163,184,.08);\n}\n.k8s-item.sev-error { border-left: 3px solid #ef4444; background: rgba(239,68,68,.12); }\n.k8s-item.sev-warn { border-left: 3px solid #f59e0b; background: rgba(245,158,11,.12); }\n.k8s-item.sev-info { border-left: 3px solid #38bdf8; }\n.k8s-ln { font-size: 11px; opacity: .75; }\n.k8s-ok { padding: 8px; border-radius: 6px; background: rgba(34,197,94,.14); color: #86efac; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "yaml-k8s-linter: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "YAML / K8s",
      guide: [{ id: "yaml-k8s-linter", order: 56, title: () => "YAML & K8s Linter", description: () => "YAML tab/duplicate-key linter & Kubernetes security hardening auditor", icon: HelmIcon }]
    });
  }, "yaml-k8s-linter: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(K8sAuditPanel, {})
  )), "yaml-k8s-linter: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "yaml-k8s-linter-modal", order: 78, inject: () => ({ store }) },
    ModalHost
  )), "yaml-k8s-linter: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "yaml-k8s-linter-trigger", order: 45, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "yaml-k8s-linter: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

window.__ModuleLoader__.load({id:"dsh-dockerfile-auditor",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/docker-core.mjs
function auditDockerfile(rawText) {
  const lines = String(rawText || "").split(/\r?\n/);
  const findings = [];
  let stageCount = 0;
  let lastUser = "";
  let hasHealthcheck = false;
  let hasWorkdir = false;
  lines.forEach((rawLine, idx) => {
    const lineNo = idx + 1;
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) return;
    const fromMatch = /^FROM\s+(?:--platform=\S+\s+)?([^\s]+)/i.exec(line);
    if (fromMatch) {
      stageCount += 1;
      const image = fromMatch[1];
      if (!image.includes(":") && !image.includes("@sha256:") && image.toLowerCase() !== "scratch") {
        findings.push({ line: lineNo, severity: "medium", rule: "DF001", message: `Unpinned base image "${image}" (pin explicit tag or @sha256 digest).` });
      } else if (/:latest$/i.test(image)) {
        findings.push({ line: lineNo, severity: "medium", rule: "DF002", message: `Avoid mutable ":latest" tag on "${image}".` });
      }
      return;
    }
    if (/^USER\s+/i.test(line)) {
      lastUser = line.replace(/^USER\s+/i, "").trim().toLowerCase();
      return;
    }
    if (/^HEALTHCHECK\s+/i.test(line)) {
      hasHealthcheck = true;
      return;
    }
    if (/^WORKDIR\s+/i.test(line)) {
      hasWorkdir = true;
      const dir = line.replace(/^WORKDIR\s+/i, "").trim();
      if (!dir.startsWith("/") && !dir.startsWith("$")) {
        findings.push({ line: lineNo, severity: "low", rule: "DF003", message: `Use an absolute WORKDIR path instead of "${dir}".` });
      }
      return;
    }
    if (/^ADD\s+https?:\/\//i.test(line)) {
      findings.push({ line: lineNo, severity: "high", rule: "DF004", message: "Avoid ADD with remote URLs; use curl/wget with checksum verification." });
    } else if (/^ADD\s+/i.test(line) && !/\.(?:tar|tgz|gz|bz2|xz)\b/i.test(line)) {
      findings.push({ line: lineNo, severity: "low", rule: "DF005", message: "Prefer COPY over ADD for local files/directories." });
    }
    if (/^ENV\s+[^\n]*(?:SECRET|PASSWORD|TOKEN|API_KEY)\s*=/i.test(line) || /^ARG\s+[^\n]*(?:SECRET|PASSWORD|TOKEN|API_KEY)\s*=/i.test(line)) {
      findings.push({ line: lineNo, severity: "high", rule: "DF006", message: "Never bake secrets into ENV/ARG layers; use runtime secrets or BuildKit --mount=type=secret." });
    }
    if (/^RUN\s+.*(?:curl|wget)\s+[^\n|]+\|\s*(?:sh|bash)\b/i.test(line)) {
      findings.push({ line: lineNo, severity: "high", rule: "DF007", message: "Pipe-to-shell remote script execution detected in RUN." });
    }
    if (/^RUN\s+.*apt-get\s+install/i.test(line) && !/--no-install-recommends/i.test(line)) {
      findings.push({ line: lineNo, severity: "low", rule: "DF008", message: "Add --no-install-recommends and clean /var/lib/apt/lists/* to shrink image size." });
    }
    if (/^RUN\s+.*\bsudo\b/i.test(line)) {
      findings.push({ line: lineNo, severity: "medium", rule: "DF009", message: "Avoid sudo inside Dockerfile RUN commands." });
    }
  });
  if (stageCount > 0 && (!lastUser || lastUser === "root" || lastUser === "0" || lastUser === "0:0")) {
    findings.push({ line: lines.length, severity: "high", rule: "DF010", message: "Final stage runs as root; add a dedicated non-root USER." });
  }
  if (stageCount > 0 && !hasWorkdir) {
    findings.push({ line: 1, severity: "low", rule: "DF011", message: "Define an explicit WORKDIR." });
  }
  if (stageCount > 0 && !hasHealthcheck) {
    findings.push({ line: lines.length, severity: "low", rule: "DF012", message: "Consider adding a HEALTHCHECK instruction for production readiness." });
  }
  const penalty = findings.reduce((acc, f) => acc + (f.severity === "high" ? 20 : f.severity === "medium" ? 10 : 4), 0);
  const score = Math.max(0, 100 - penalty);
  return {
    stageCount,
    multiStage: stageCount > 1,
    hasNonRootUser: Boolean(lastUser && lastUser !== "root" && lastUser !== "0" && lastUser !== "0:0"),
    score,
    grade: score >= 90 ? "A" : score >= 75 ? "B" : score >= 60 ? "C" : "D",
    findings
  };
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-dockerfile-auditor";
var TAB_KIND = "dockerfile-auditor";
var inject = ["slots"];
var SAMPLE_DF = `FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .

FROM node:22-alpine
WORKDIR /app
COPY --from=builder /app .
USER node
HEALTHCHECK CMD wget -qO- http://127.0.0.1:3000/health || exit 1
CMD ["node", "server.js"]`;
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
function BoxIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polyline", { points: "3.27 6.96 12 12.01 20.73 6.96" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "12", y1: "22.08", x2: "12", y2: "12" })
  ] });
}
function DockerPanel({ onClose }) {
  const [file, setFile] = (0, import_react.useState)("");
  const [raw, setRaw] = (0, import_react.useState)(SAMPLE_DF);
  const [notice, setNotice] = (0, import_react.useState)("");
  const audit = (0, import_react.useMemo)(() => auditDockerfile(raw), [raw]);
  const loadFile = async () => {
    if (!file.trim()) return;
    const r = await fetch(`/docker-audit-api/read?file=${encodeURIComponent(file.trim())}`).then((x) => x.json());
    if (r.ok) {
      setRaw(r.raw);
      setNotice(`Loaded ${r.file}`);
    } else {
      setNotice(r.error || "Read failed");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dfa-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dfa-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Dockerfile Auditor" }),
      onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dfa-row", style: { marginBottom: 6 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "dfa-input", value: file, onChange: (e) => setFile(e.target.value), placeholder: "Optional path to Dockerfile..." }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "dfa-primary", onClick: loadFile, children: "Load" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: `dfa-score grade-${audit.grade}`, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("b", { children: [
          audit.score,
          "/100"
        ] }),
        " (Grade ",
        audit.grade,
        ")"
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("small", { children: [
        "Stages: ",
        audit.stageCount,
        " \xB7 Non-root: ",
        audit.hasNonRootUser ? "Yes" : "No"
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 7, value: raw, onChange: (e) => setRaw(e.target.value), spellCheck: false }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dfa-list", children: [
      !audit.findings.length && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dfa-ok", children: "All security & image best-practice checks passed!" }),
      audit.findings.map((f, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: `dfa-item sev-${f.severity}`, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("b", { children: [
          "[",
          f.severity.toUpperCase(),
          "] ",
          f.rule,
          " (L",
          f.line,
          ")"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { children: f.message })
      ] }, i))
    ] }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dfa-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dfa-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dfa-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DockerPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "dfa-tbtn", title: "Dockerfile Security Auditor", "aria-label": "Dockerfile Auditor", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(BoxIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".dfa-panel { padding:12px; color:#e6edf8; font:12px/1.5 system-ui,-apple-system,sans-serif; }\n.dfa-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }\n.dfa-row { display:flex; align-items:center; gap:6px; }\n.dfa-input, .dfa-panel textarea { background:#0e1524; color:#e6edf8; border:1px solid #ffffff28; border-radius:6px; padding:5px 8px; font:11px/1.45 ui-monospace,Consolas,monospace; box-sizing:border-box; }\n.dfa-input { flex:1; }\n.dfa-panel textarea { width:100%; margin-bottom:8px; resize:vertical; }\n.dfa-panel button { padding:4px 8px; border-radius:6px; border:1px solid #ffffff24; background:#192338; color:#e6edf8; cursor:pointer; font-size:11px; }\n.dfa-primary { background:#2563eb33!important; border-color:#60a5fa88!important; color:#bfdbfe!important; }\n.dfa-score { display:flex; justify-content:space-between; align-items:center; padding:8px 10px; border-radius:8px; margin-bottom:8px; background:#122b22; border:1px solid #34d39955; }\n.dfa-score.grade-C, .dfa-score.grade-D { background:#35161e; border-color:#f8717166; }\n.dfa-list { display:flex; flex-direction:column; gap:5px; max-height:200px; overflow-y:auto; }\n.dfa-ok { padding:8px; border-radius:6px; background:#122b22; color:#86efac; }\n.dfa-item { padding:6px 8px; border-radius:6px; font-size:11px; border:1px solid #ffffff1a; background:#121928; }\n.dfa-item.sev-high { border-color:#f8717166; background:#2b1218; color:#fecaca; }\n.dfa-item.sev-medium { border-color:#fbbf2466; background:#2b2210; color:#fde68a; }\n.dfa-notice { margin-top:8px; padding:6px 8px; border-radius:6px; background:#1c2940; color:#93c5fd; font-size:11px; }\n.dfa-mask { position:fixed; inset:0; z-index:9998; background:#00000070; display:grid; place-items:center; padding:16px; }\n.dfa-modal { width:min(640px,100%); background:#0f1624; border:1px solid #2b3a59; border-radius:12px; box-shadow:0 16px 48px #000a; }\n.dfa-tbtn { width:28px; height:28px; display:inline-grid; place-items:center; border:0; border-radius:6px; background:transparent; color:inherit; cursor:pointer; }\n.dfa-tbtn:hover { background:#ffffff14; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "dockerfile-auditor: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "Dockerfile",
      guide: [{ id: "dockerfile-auditor", order: 41, title: () => "Dockerfile Auditor", description: () => "Offline Dockerfile security & best-practice static auditor", icon: BoxIcon }]
    });
  }, "dockerfile-auditor: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DockerPanel, {})
  )), "dockerfile-auditor: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "dockerfile-auditor-modal", order: 63, inject: () => ({ store }) },
    ModalHost
  )), "dockerfile-auditor: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "dockerfile-auditor-trigger", order: 60, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "dockerfile-auditor: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

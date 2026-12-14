window.__ModuleLoader__.load({id:"dsh-docker-compose-auditor",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/compose-core.mjs
function stripQuotes(s) {
  return String(s ?? "").trim().replace(/^["']|["']$/g, "");
}
function extractHostPort(spec) {
  const clean = stripQuotes(spec).split("/")[0];
  const parts = clean.split(":");
  if (parts.length === 2) return parts[0];
  if (parts.length === 3) return `${parts[0]}:${parts[1]}`;
  return null;
}
function auditComposeYaml(rawYaml) {
  const lines = String(rawYaml ?? "").split(/\r?\n/);
  const services = [];
  let inServices = false;
  let svcIndent = null;
  let curSvc = null;
  let curProp = null;
  let propIndent = null;
  for (const raw of lines) {
    if (!raw.trim() || /^\s*#/.test(raw)) continue;
    const indent = raw.match(/^ */)[0].length;
    const trimmed = raw.trim();
    if (indent === 0) {
      inServices = /^services\s*:/.test(trimmed);
      curSvc = null;
      curProp = null;
      svcIndent = null;
      continue;
    }
    if (!inServices) continue;
    if (svcIndent === null) svcIndent = indent;
    if (indent === svcIndent && /^([A-Za-z0-9_.-]+)\s*:/.test(trimmed)) {
      const name = trimmed.split(":")[0].trim();
      curSvc = {
        name,
        image: "",
        build: false,
        ports: [],
        dependsOn: [],
        volumes: [],
        restart: "",
        privileged: false,
        networkMode: ""
      };
      services.push(curSvc);
      curProp = null;
      propIndent = null;
      continue;
    }
    if (!curSvc) continue;
    if (propIndent === null || indent <= propIndent) {
      const kv = /^([A-Za-z0-9_-]+)\s*:\s*(.*)$/.exec(trimmed);
      if (kv) {
        propIndent = indent;
        curProp = kv[1];
        const val = stripQuotes(kv[2].replace(/\s+#.*$/, ""));
        if (curProp === "image" && val) curSvc.image = val;
        else if (curProp === "build") curSvc.build = true;
        else if (curProp === "restart" && val) curSvc.restart = val;
        else if (curProp === "privileged" && val.toLowerCase() === "true") curSvc.privileged = true;
        else if (curProp === "network_mode" && val) curSvc.networkMode = val;
        continue;
      }
    }
    if (curProp === "ports" && trimmed.startsWith("-")) {
      curSvc.ports.push(stripQuotes(trimmed.slice(1).trim()));
    } else if (curProp === "volumes" && trimmed.startsWith("-")) {
      curSvc.volumes.push(stripQuotes(trimmed.slice(1).trim()));
    } else if (curProp === "depends_on") {
      if (trimmed.startsWith("-")) {
        curSvc.dependsOn.push(stripQuotes(trimmed.slice(1).trim()));
      } else if (/^([A-Za-z0-9_.-]+)\s*:/.test(trimmed)) {
        const dep = trimmed.split(":")[0].trim();
        if (dep !== "condition" && dep !== "restart" && dep !== "required") curSvc.dependsOn.push(dep);
      }
    }
  }
  const findings = [];
  const svcNames = new Set(services.map((s) => s.name));
  const hostPortOwners = /* @__PURE__ */ new Map();
  for (const s of services) {
    if (s.privileged) {
      findings.push({ severity: "error", rule: "COMPOSE_PRIVILEGED", service: s.name, message: `Service "${s.name}" runs with privileged: true.` });
    }
    if (s.volumes.some((v) => v.includes("/var/run/docker.sock"))) {
      findings.push({ severity: "error", rule: "COMPOSE_DOCKER_SOCK", service: s.name, message: `Service "${s.name}" mounts /var/run/docker.sock (host root equivalent).` });
    }
    if (s.networkMode === "host") {
      findings.push({ severity: "warn", rule: "COMPOSE_HOST_NET", service: s.name, message: `Service "${s.name}" uses network_mode: host.` });
    }
    if (s.image && (/:latest$/i.test(s.image) || !s.image.includes(":") && !s.image.includes("@sha256:"))) {
      findings.push({ severity: "warn", rule: "COMPOSE_LATEST_TAG", service: s.name, message: `Service "${s.name}" uses mutable image tag "${s.image}".` });
    }
    if (!s.restart) {
      findings.push({ severity: "info", rule: "COMPOSE_NO_RESTART", service: s.name, message: `Service "${s.name}" omits an explicit restart policy.` });
    }
    for (const dep of s.dependsOn) {
      if (!svcNames.has(dep)) {
        findings.push({ severity: "error", rule: "COMPOSE_MISSING_DEP", service: s.name, message: `Service "${s.name}" depends_on undefined service "${dep}".` });
      }
    }
    for (const p of s.ports) {
      const hp = extractHostPort(p);
      if (!hp) continue;
      const normalized = hp.includes(":") ? hp : `0.0.0.0:${hp}`;
      if (hostPortOwners.has(normalized)) {
        findings.push({
          severity: "error",
          rule: "COMPOSE_PORT_COLLISION",
          service: s.name,
          message: `Host port collision on ${normalized} between "${hostPortOwners.get(normalized)}" and "${s.name}".`
        });
      } else {
        hostPortOwners.set(normalized, s.name);
      }
    }
  }
  const graph = new Map(services.map((s) => [s.name, s.dependsOn]));
  const state = /* @__PURE__ */ new Map();
  function dfs(node, path) {
    state.set(node, 1);
    for (const next of graph.get(node) || []) {
      if (!graph.has(next)) continue;
      if (state.get(next) === 1) {
        findings.push({
          severity: "error",
          rule: "COMPOSE_DEPENDS_CYCLE",
          service: node,
          message: `Circular depends_on cycle detected: ${[...path, next].join(" -> ")}.`
        });
      } else if (!state.get(next)) {
        dfs(next, [...path, next]);
      }
    }
    state.set(node, 2);
  }
  for (const s of services) {
    if (!state.get(s.name)) dfs(s.name, [s.name]);
  }
  let score = 100;
  for (const f of findings) {
    if (f.severity === "error") score -= 24;
    else if (f.severity === "warn") score -= 10;
    else score -= 4;
  }
  score = Math.max(0, score);
  const topology = services.map((s) => {
    const portTag = s.ports.length ? ` [${s.ports.join(", ")}]` : "";
    const depsTag = s.dependsOn.length ? ` \u2500\u2500\u25B6 ${s.dependsOn.join(", ")}` : "";
    return `\u2022 ${s.name}${portTag}${depsTag}`;
  }).join("\n");
  return {
    score,
    serviceCount: services.length,
    services,
    findings,
    topology,
    counts: {
      error: findings.filter((f) => f.severity === "error").length,
      warn: findings.filter((f) => f.severity === "warn").length,
      info: findings.filter((f) => f.severity === "info").length
    }
  };
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-docker-compose-auditor";
var TAB_KIND = "docker-compose-auditor";
var inject = ["slots"];
var SAMPLE_COMPOSE = `services:
  web:
    image: nginx:1.27-alpine
    restart: unless-stopped
    ports:
      - "8080:80"
    depends_on:
      - api
  api:
    image: node:latest
    ports:
      - "8080:4000"
    depends_on:
      - db
  db:
    image: postgres:16-alpine
    restart: unless-stopped`;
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
function LayersIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polygon", { points: "12 2 2 7 12 12 22 7 12 2" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polyline", { points: "2 12 12 17 22 12" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polyline", { points: "2 17 12 22 22 17" })
  ] });
}
function ComposeAuditPanel({ onClose }) {
  const [yaml, setYaml] = (0, import_react.useState)(SAMPLE_COMPOSE);
  const res = (0, import_react.useMemo)(() => auditComposeYaml(yaml), [yaml]);
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "cmp-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "cmp-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Compose Auditor" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "cmp-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "cmp-score", children: [
          res.score,
          "/100 \xB7 ",
          res.serviceCount,
          " svc"
        ] }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 9, value: yaml, onChange: (e) => setYaml(e.target.value), spellCheck: false }),
    res.topology && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "cmp-pre", children: res.topology }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "cmp-list", children: !res.findings.length ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "cmp-ok", children: "All checks passed (no port collisions, cycles, or risky mounts)." }) : res.findings.map((f, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: `cmp-item sev-${f.severity}`, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: f.severity.toUpperCase() }),
      " ",
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: f.rule }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: f.message })
    ] }, i)) })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "cmp-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "cmp-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ComposeAuditPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "cmp-tbtn", title: "Docker Compose Port-Collision, Cycle & Security Auditor", "aria-label": "Compose Auditor", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LayersIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".cmp-tbtn {\n  display: inline-flex; align-items: center; justify-content: center;\n  width: 28px; height: 28px; border: 0; border-radius: 6px;\n  background: transparent; color: inherit; cursor: pointer;\n}\n.cmp-tbtn:hover { background: rgba(128,128,128,.16); }\n.cmp-mask {\n  position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;\n  background: rgba(10,12,18,.56); backdrop-filter: blur(2px);\n}\n.cmp-modal {\n  width: min(740px, 94vw); max-height: 86vh; overflow: auto; border-radius: 12px;\n  background: var(--bg-primary, #14171f); color: var(--text-primary, #e7eaf0);\n  border: 1px solid rgba(148,163,184,.25); padding: 14px;\n}\n.cmp-panel { display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; }\n.cmp-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }\n.cmp-row { display: flex; align-items: center; gap: 8px; }\n.cmp-score { padding: 2px 8px; border-radius: 99px; background: rgba(56,189,248,.16); color: #7dd3fc; font-weight: 700; font-size: 11.5px; }\n.cmp-panel textarea {\n  width: 100%; box-sizing: border-box; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n  font-size: 12px; padding: 8px; border-radius: 6px; border: 1px solid rgba(148,163,184,.28);\n  background: rgba(15,23,42,.38); color: inherit;\n}\n.cmp-panel button {\n  border: 1px solid rgba(148,163,184,.3); border-radius: 6px; padding: 3px 9px;\n  background: rgba(148,163,184,.12); color: inherit; cursor: pointer; font-size: 12px;\n}\n.cmp-pre {\n  margin: 0; padding: 8px 10px; border-radius: 8px;\n  background: rgba(15,23,42,.5); border: 1px solid rgba(148,163,184,.2);\n  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.5px;\n}\n.cmp-list { display: flex; flex-direction: column; gap: 5px; max-height: 240px; overflow: auto; }\n.cmp-item { display: flex; flex-wrap: wrap; gap: 6px; padding: 5px 8px; border-radius: 6px; background: rgba(148,163,184,.08); font-size: 12px; }\n.cmp-item.sev-error { border-left: 3px solid #ef4444; background: rgba(239,68,68,.12); }\n.cmp-item.sev-warn { border-left: 3px solid #f59e0b; background: rgba(245,158,11,.12); }\n.cmp-item.sev-info { border-left: 3px solid #38bdf8; }\n.cmp-ok { padding: 8px; border-radius: 6px; background: rgba(34,197,94,.14); color: #86efac; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "docker-compose-auditor: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "Compose Audit",
      guide: [{ id: "docker-compose-auditor", order: 63, title: () => "Docker Compose Auditor", description: () => "Port-collision detector, circular depends_on graph & security auditor", icon: LayersIcon }]
    });
  }, "docker-compose-auditor: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ComposeAuditPanel, {})
  )), "docker-compose-auditor: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "docker-compose-auditor-modal", order: 85, inject: () => ({ store }) },
    ModalHost
  )), "docker-compose-auditor: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "docker-compose-auditor-trigger", order: 38, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "docker-compose-auditor: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

window.__ModuleLoader__.load({id:"dsh-ssh-config-studio",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/ssh-core.mjs
function auditSshConfig(rawText) {
  const lines = String(rawText ?? "").split(/\r?\n/);
  const hosts = [];
  const findings = [];
  const seenAliases = /* @__PURE__ */ new Set();
  let cur = null;
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const m = /^([A-Za-z0-9_-]+)(?:\s+|\s*=\s*)(.+)$/.exec(trimmed);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const val = m[2].replace(/\s+#.*$/, "").trim();
    const lineNo = i + 1;
    if (key === "host") {
      const aliases = val.split(/\s+/).filter(Boolean);
      for (const a of aliases) {
        if (a !== "*" && seenAliases.has(a)) {
          findings.push({ severity: "warn", rule: "SSH_DUP_HOST", line: lineNo, message: `Duplicate Host alias "${a}".` });
        }
        seenAliases.add(a);
      }
      cur = { host: val, line: lineNo, options: {} };
      hosts.push(cur);
      continue;
    }
    if (!cur) {
      cur = { host: "(global)", line: lineNo, options: {} };
      hosts.push(cur);
    }
    cur.options[key] = val;
    if (key === "stricthostkeychecking" && val.toLowerCase() === "no") {
      findings.push({ severity: "error", rule: "SSH_NO_HOST_VERIFY", line: lineNo, message: `Host "${cur.host}" disables StrictHostKeyChecking (MITM risk; prefer "accept-new" or "yes").` });
    }
    if (key === "forwardagent" && val.toLowerCase() === "yes" && cur.host.includes("*")) {
      findings.push({ severity: "error", rule: "SSH_WILDCARD_AGENT_FWD", line: lineNo, message: `Wildcard Host "${cur.host}" enables ForwardAgent yes (agent hijacking risk).` });
    }
    if (key === "passwordauthentication" && val.toLowerCase() === "yes") {
      findings.push({ severity: "warn", rule: "SSH_PASSWORD_AUTH", line: lineNo, message: `Host "${cur.host}" enables PasswordAuthentication (prefer SSH keys).` });
    }
    if (key === "user" && val.toLowerCase() === "root") {
      findings.push({ severity: "info", rule: "SSH_ROOT_USER", line: lineNo, message: `Host "${cur.host}" connects directly as root.` });
    }
  }
  let score = 100;
  for (const f of findings) {
    if (f.severity === "error") score -= 28;
    else if (f.severity === "warn") score -= 12;
    else score -= 4;
  }
  return {
    score: Math.max(0, score),
    hostCount: hosts.length,
    hosts,
    findings
  };
}
function buildSshTunnelCmd({ localPort = 8080, target = "127.0.0.1:5432", jumpHost = "bastion", bindAll = false } = {}) {
  const bind = bindAll ? "0.0.0.0" : "127.0.0.1";
  const port = Math.max(1, Math.min(65535, Number(localPort) || 8080));
  const cleanTarget = String(target || "127.0.0.1:5432").trim().replace(/\s+/g, "");
  const cleanJump = String(jumpHost || "bastion").trim().replace(/\s+/g, "");
  return `ssh -N -o ExitOnForwardFailure=yes -o ServerAliveInterval=30 -L ${bind}:${port}:${cleanTarget} ${cleanJump}`;
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-ssh-config-studio";
var TAB_KIND = "ssh-config-studio";
var inject = ["slots"];
var SAMPLE_SSH = `Host *
  ServerAliveInterval 60
  ForwardAgent yes

Host prod-bastion
  HostName bastion.example.com
  User deploy
  Port 2222
  StrictHostKeyChecking no`;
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
function KeyLockIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "3", y: "11", width: "18", height: "10", rx: "2" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M7 11V7a5 5 0 0 1 10 0v4" })
  ] });
}
function SshStudioPanel({ onClose }) {
  const [cfg, setCfg] = (0, import_react.useState)(SAMPLE_SSH);
  const [localPort, setLocalPort] = (0, import_react.useState)("15432");
  const [target, setTarget] = (0, import_react.useState)("127.0.0.1:5432");
  const [jumpHost, setJumpHost] = (0, import_react.useState)("prod-bastion");
  const [notice, setNotice] = (0, import_react.useState)("");
  const audit = (0, import_react.useMemo)(() => auditSshConfig(cfg), [cfg]);
  const tunnel = (0, import_react.useMemo)(() => buildSshTunnelCmd({ localPort, target, jumpHost }), [localPort, target, jumpHost]);
  const copyTunnel = async () => {
    try {
      await navigator.clipboard.writeText(tunnel);
      setNotice("Copied SSH tunnel command.");
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ssh-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ssh-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "SSH Config & Tunnel Studio" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ssh-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "ssh-score", children: [
          audit.score,
          "/100 \xB7 ",
          audit.hostCount,
          " host(s)"
        ] }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 7, value: cfg, onChange: (e) => setCfg(e.target.value), spellCheck: false }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ssh-list", children: !audit.findings.length ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ssh-ok", children: "No OpenSSH config security issues detected." }) : audit.findings.map((f, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: `ssh-item sev-${f.severity}`, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: f.severity.toUpperCase() }),
      " ",
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: f.rule }),
      " ",
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
        "L",
        f.line,
        ": ",
        f.message
      ] })
    ] }, i)) }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ssh-grid3", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "text", value: localPort, onChange: (e) => setLocalPort(e.target.value), placeholder: "Local port" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "text", value: target, onChange: (e) => setTarget(e.target.value), placeholder: "Remote target" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "text", value: jumpHost, onChange: (e) => setJumpHost(e.target.value), placeholder: "Jump host" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ssh-row", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { className: "ssh-cmd", children: tunnel }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "ssh-primary", onClick: copyTunnel, children: "Copy" })
    ] }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ssh-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ssh-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ssh-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SshStudioPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "ssh-tbtn", title: "OpenSSH Config Security Auditor & Tunnel Builder", "aria-label": "SSH Studio", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(KeyLockIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".ssh-tbtn {\n  display: inline-flex; align-items: center; justify-content: center;\n  width: 28px; height: 28px; border: 0; border-radius: 6px;\n  background: transparent; color: inherit; cursor: pointer;\n}\n.ssh-tbtn:hover { background: rgba(128,128,128,.16); }\n.ssh-mask {\n  position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;\n  background: rgba(10,12,18,.56); backdrop-filter: blur(2px);\n}\n.ssh-modal {\n  width: min(740px, 94vw); max-height: 86vh; overflow: auto; border-radius: 12px;\n  background: var(--bg-primary, #14171f); color: var(--text-primary, #e7eaf0);\n  border: 1px solid rgba(148,163,184,.25); padding: 14px;\n}\n.ssh-panel { display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; }\n.ssh-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }\n.ssh-row { display: flex; align-items: center; gap: 8px; }\n.ssh-score { padding: 2px 8px; border-radius: 99px; background: rgba(56,189,248,.16); color: #7dd3fc; font-weight: 700; font-size: 11.5px; }\n.ssh-grid3 { display: grid; grid-template-columns: 1fr 1.6fr 1.2fr; gap: 6px; }\n.ssh-panel input, .ssh-panel textarea {\n  width: 100%; box-sizing: border-box; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n  font-size: 12px; padding: 6px 8px; border-radius: 6px; border: 1px solid rgba(148,163,184,.28);\n  background: rgba(15,23,42,.38); color: inherit;\n}\n.ssh-panel button {\n  border: 1px solid rgba(148,163,184,.3); border-radius: 6px; padding: 3px 9px;\n  background: rgba(148,163,184,.12); color: inherit; cursor: pointer; font-size: 12px;\n}\n.ssh-panel button.ssh-primary { background: #2563eb; border-color: #2563eb; color: #fff; }\n.ssh-list { display: flex; flex-direction: column; gap: 5px; max-height: 200px; overflow: auto; }\n.ssh-item { display: flex; flex-wrap: wrap; gap: 6px; padding: 5px 8px; border-radius: 6px; background: rgba(148,163,184,.08); font-size: 12px; }\n.ssh-item.sev-error { border-left: 3px solid #ef4444; background: rgba(239,68,68,.12); }\n.ssh-item.sev-warn { border-left: 3px solid #f59e0b; background: rgba(245,158,11,.12); }\n.ssh-item.sev-info { border-left: 3px solid #38bdf8; }\n.ssh-ok { padding: 7px 9px; border-radius: 6px; background: rgba(34,197,94,.14); color: #86efac; }\n.ssh-cmd { flex: 1; padding: 6px 8px; border-radius: 6px; background: rgba(15,23,42,.5); word-break: break-all; font-size: 11.5px; }\n.ssh-notice { font-size: 11.5px; color: #38bdf8; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "ssh-config-studio: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "SSH Studio",
      guide: [{ id: "ssh-config-studio", order: 71, title: () => "SSH Config Studio", description: () => "OpenSSH config MITM/ForwardAgent auditor & local port-forwarding builder", icon: KeyLockIcon }]
    });
  }, "ssh-config-studio: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SshStudioPanel, {})
  )), "ssh-config-studio: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "ssh-config-studio-modal", order: 93, inject: () => ({ store }) },
    ModalHost
  )), "ssh-config-studio: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "ssh-config-studio-trigger", order: 30, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "ssh-config-studio: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

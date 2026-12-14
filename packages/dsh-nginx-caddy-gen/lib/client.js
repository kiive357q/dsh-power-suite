window.__ModuleLoader__.load({id:"dsh-nginx-caddy-gen",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/proxy-core.mjs
function cleanHost(val, fallback) {
  return String(val || fallback).trim().replace(/[\r\n;{}\s]+/g, "") || fallback;
}
function generateNginxConfig({
  domain = "api.example.com",
  upstream = "http://127.0.0.1:4000",
  websocket = true,
  sseStreaming = true,
  securityHeaders = true,
  maxBodyMb = 50,
  tls = true
} = {}) {
  const host = cleanHost(domain, "api.example.com");
  const up = cleanHost(upstream, "http://127.0.0.1:4000");
  const lines = [];
  if (tls) {
    lines.push(
      "server {",
      "  listen 80;",
      `  server_name ${host};`,
      "  return 301 https://$host$request_uri;",
      "}",
      "",
      "server {",
      "  listen 443 ssl http2;",
      `  server_name ${host};`,
      `  ssl_certificate /etc/letsencrypt/live/${host}/fullchain.pem;`,
      `  ssl_certificate_key /etc/letsencrypt/live/${host}/privkey.pem;`,
      "  ssl_protocols TLSv1.2 TLSv1.3;"
    );
  } else {
    lines.push("server {", "  listen 80;", `  server_name ${host};`);
  }
  lines.push(`  client_max_body_size ${Math.max(1, Number(maxBodyMb) || 50)}M;`);
  if (securityHeaders) {
    lines.push(
      '  add_header X-Content-Type-Options "nosniff" always;',
      '  add_header X-Frame-Options "DENY" always;',
      '  add_header Referrer-Policy "strict-origin-when-cross-origin" always;'
    );
    if (tls) lines.push('  add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;');
  }
  lines.push(
    "",
    "  location / {",
    `    proxy_pass ${up};`,
    "    proxy_http_version 1.1;",
    "    proxy_set_header Host $host;",
    "    proxy_set_header X-Real-IP $remote_addr;",
    "    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;",
    "    proxy_set_header X-Forwarded-Proto $scheme;"
  );
  if (websocket) {
    lines.push(
      "    proxy_set_header Upgrade $http_upgrade;",
      '    proxy_set_header Connection "upgrade";'
    );
  }
  if (sseStreaming) {
    lines.push(
      "    # Unbuffered SSE / LLM token streaming",
      "    proxy_buffering off;",
      "    proxy_cache off;",
      "    chunked_transfer_encoding on;",
      "    proxy_read_timeout 600s;"
    );
  }
  lines.push("  }", "}");
  return lines.join("\n");
}
function generateCaddyfile({
  domain = "api.example.com",
  upstream = "127.0.0.1:4000",
  sseStreaming = true,
  securityHeaders = true
} = {}) {
  const host = cleanHost(domain, "api.example.com");
  const up = cleanHost(upstream, "127.0.0.1:4000").replace(/^https?:\/\//, "");
  const lines = [`${host} {`, "  encode zstd gzip"];
  if (securityHeaders) {
    lines.push(
      "  header {",
      '    Strict-Transport-Security "max-age=31536000; includeSubDomains"',
      '    X-Content-Type-Options "nosniff"',
      '    X-Frame-Options "DENY"',
      '    Referrer-Policy "strict-origin-when-cross-origin"',
      "    -Server",
      "  }"
    );
  }
  if (sseStreaming) {
    lines.push(`  reverse_proxy ${up} {`, "    flush_interval -1", "  }");
  } else {
    lines.push(`  reverse_proxy ${up}`);
  }
  lines.push("}");
  return lines.join("\n");
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-nginx-caddy-gen";
var TAB_KIND = "nginx-caddy-gen";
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
function RouterIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "3", y: "14", width: "18", height: "6", rx: "2" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M7 14V7M17 14V9M4.5 9.5L7 7l2.5 2.5" })
  ] });
}
function ProxyGenPanel({ onClose }) {
  const [domain, setDomain] = (0, import_react.useState)("llm.example.com");
  const [upstream, setUpstream] = (0, import_react.useState)("http://127.0.0.1:4000");
  const [tab, setTab] = (0, import_react.useState)("nginx");
  const [websocket, setWebsocket] = (0, import_react.useState)(true);
  const [sseStreaming, setSseStreaming] = (0, import_react.useState)(true);
  const [securityHeaders, setSecurityHeaders] = (0, import_react.useState)(true);
  const [tls, setTls] = (0, import_react.useState)(true);
  const [notice, setNotice] = (0, import_react.useState)("");
  const cfg = (0, import_react.useMemo)(
    () => tab === "nginx" ? generateNginxConfig({ domain, upstream, websocket, sseStreaming, securityHeaders, tls }) : generateCaddyfile({ domain, upstream, sseStreaming, securityHeaders }),
    [tab, domain, upstream, websocket, sseStreaming, securityHeaders, tls]
  );
  const copyCfg = async () => {
    try {
      await navigator.clipboard.writeText(cfg);
      setNotice(`Copied ${tab} reverse-proxy config.`);
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "prx-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "prx-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Nginx & Caddy Gen" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "prx-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: tab === "nginx" ? "prx-primary" : "", onClick: () => setTab("nginx"), children: "Nginx" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: tab === "caddy" ? "prx-primary" : "", onClick: () => setTab("caddy"), children: "Caddy" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: copyCfg, children: "Copy" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "prx-grid", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "text", value: domain, onChange: (e) => setDomain(e.target.value), placeholder: "Domain" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "text", value: upstream, onChange: (e) => setUpstream(e.target.value), placeholder: "Upstream URL" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "prx-row", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { className: "prx-chk", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked: sseStreaming, onChange: (e) => setSseStreaming(e.target.checked) }),
        " SSE / LLM Streaming"
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { className: "prx-chk", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked: securityHeaders, onChange: (e) => setSecurityHeaders(e.target.checked) }),
        " Security Headers"
      ] }),
      tab === "nginx" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { className: "prx-chk", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked: websocket, onChange: (e) => setWebsocket(e.target.checked) }),
          " WebSocket"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { className: "prx-chk", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked: tls, onChange: (e) => setTls(e.target.checked) }),
          " HTTPS TLS"
        ] })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "prx-pre", children: cfg }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "prx-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "prx-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "prx-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ProxyGenPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "prx-tbtn", title: "Nginx & Caddy Reverse-Proxy Generator (SSE/WebSocket/TLS)", "aria-label": "Proxy Gen", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RouterIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = '.prx-tbtn {\n  display: inline-flex; align-items: center; justify-content: center;\n  width: 28px; height: 28px; border: 0; border-radius: 6px;\n  background: transparent; color: inherit; cursor: pointer;\n}\n.prx-tbtn:hover { background: rgba(128,128,128,.16); }\n.prx-mask {\n  position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;\n  background: rgba(10,12,18,.56); backdrop-filter: blur(2px);\n}\n.prx-modal {\n  width: min(740px, 94vw); max-height: 86vh; overflow: auto; border-radius: 12px;\n  background: var(--bg-primary, #14171f); color: var(--text-primary, #e7eaf0);\n  border: 1px solid rgba(148,163,184,.25); padding: 14px;\n}\n.prx-panel { display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; }\n.prx-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }\n.prx-row { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }\n.prx-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }\n.prx-panel input[type="text"] {\n  width: 100%; box-sizing: border-box; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n  font-size: 12px; padding: 6px 8px; border-radius: 6px; border: 1px solid rgba(148,163,184,.28);\n  background: rgba(15,23,42,.38); color: inherit;\n}\n.prx-chk { display: inline-flex; align-items: center; gap: 4px; font-size: 11.5px; }\n.prx-panel button {\n  border: 1px solid rgba(148,163,184,.3); border-radius: 6px; padding: 3px 9px;\n  background: rgba(148,163,184,.12); color: inherit; cursor: pointer; font-size: 12px;\n}\n.prx-panel button.prx-primary { background: #2563eb; border-color: #2563eb; color: #fff; }\n.prx-pre {\n  margin: 0; padding: 10px; border-radius: 8px; max-height: 320px; overflow: auto;\n  background: rgba(15,23,42,.5); border: 1px solid rgba(148,163,184,.2);\n  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.5px;\n}\n.prx-notice { font-size: 11.5px; color: #38bdf8; }\n';
    document.head.appendChild(style);
    return () => style.remove();
  }, "nginx-caddy-gen: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "Nginx / Caddy",
      guide: [{ id: "nginx-caddy-gen", order: 67, title: () => "Nginx & Caddy Gen", description: () => "WebSocket, SSE/LLM streaming & TLS-hardened reverse proxy builder", icon: RouterIcon }]
    });
  }, "nginx-caddy-gen: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ProxyGenPanel, {})
  )), "nginx-caddy-gen: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "nginx-caddy-gen-modal", order: 89, inject: () => ({ store }) },
    ModalHost
  )), "nginx-caddy-gen: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "nginx-caddy-gen-trigger", order: 34, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "nginx-caddy-gen: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

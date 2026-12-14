window.__ModuleLoader__.load({id:"dsh-http-status-headers",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/http-core.mjs
var HTTP_STATUS_CODES = [
  { code: 100, phrase: "Continue", retryable: false, cacheable: false, summary: "Client should continue sending request body." },
  { code: 101, phrase: "Switching Protocols", retryable: false, cacheable: false, summary: "Server agreed to upgrade protocol (e.g. WebSocket)." },
  { code: 200, phrase: "OK", retryable: false, cacheable: true, summary: "Request succeeded." },
  { code: 201, phrase: "Created", retryable: false, cacheable: false, summary: "Resource created; check Location header." },
  { code: 202, phrase: "Accepted", retryable: false, cacheable: false, summary: "Accepted for asynchronous processing." },
  { code: 204, phrase: "No Content", retryable: false, cacheable: false, summary: "Succeeded with empty response body." },
  { code: 206, phrase: "Partial Content", retryable: false, cacheable: true, summary: "Byte-range slice returned." },
  { code: 301, phrase: "Moved Permanently", retryable: false, cacheable: true, summary: "Permanent redirect (clients may change POST to GET)." },
  { code: 302, phrase: "Found", retryable: false, cacheable: false, summary: "Temporary redirect." },
  { code: 304, phrase: "Not Modified", retryable: false, cacheable: true, summary: "Cached representation still valid (ETag/Last-Modified)." },
  { code: 307, phrase: "Temporary Redirect", retryable: false, cacheable: false, summary: "Temporary redirect preserving HTTP method & body." },
  { code: 308, phrase: "Permanent Redirect", retryable: false, cacheable: true, summary: "Permanent redirect preserving HTTP method & body." },
  { code: 400, phrase: "Bad Request", retryable: false, cacheable: false, summary: "Malformed syntax or invalid parameters." },
  { code: 401, phrase: "Unauthorized", retryable: false, cacheable: false, summary: "Authentication required or credentials invalid." },
  { code: 403, phrase: "Forbidden", retryable: false, cacheable: false, summary: "Authenticated caller lacks permission." },
  { code: 404, phrase: "Not Found", retryable: false, cacheable: true, summary: "Target resource does not exist." },
  { code: 405, phrase: "Method Not Allowed", retryable: false, cacheable: true, summary: "HTTP method unsupported for endpoint (see Allow header)." },
  { code: 408, phrase: "Request Timeout", retryable: true, cacheable: false, summary: "Server timed out waiting for client request." },
  { code: 409, phrase: "Conflict", retryable: false, cacheable: false, summary: "State/version conflict (e.g. optimistic lock or duplicate key)." },
  { code: 410, phrase: "Gone", retryable: false, cacheable: true, summary: "Resource permanently deleted." },
  { code: 413, phrase: "Content Too Large", retryable: false, cacheable: false, summary: "Request payload exceeds server limit." },
  { code: 415, phrase: "Unsupported Media Type", retryable: false, cacheable: false, summary: "Content-Type or Content-Encoding not supported." },
  { code: 418, phrase: "I'm a teapot", retryable: false, cacheable: false, summary: "RFC 2324 Easter egg status." },
  { code: 422, phrase: "Unprocessable Content", retryable: false, cacheable: false, summary: "Syntax valid, but semantic/schema validation failed." },
  { code: 429, phrase: "Too Many Requests", retryable: true, cacheable: false, summary: "Rate limit exceeded; honor Retry-After with jittered backoff." },
  { code: 451, phrase: "Unavailable For Legal Reasons", retryable: false, cacheable: true, summary: "Blocked due to legal demand." },
  { code: 500, phrase: "Internal Server Error", retryable: true, cacheable: false, summary: "Unhandled server-side failure." },
  { code: 501, phrase: "Not Implemented", retryable: false, cacheable: true, summary: "Server does not support the requested functionality." },
  { code: 502, phrase: "Bad Gateway", retryable: true, cacheable: false, summary: "Invalid response received from upstream server." },
  { code: 503, phrase: "Service Unavailable", retryable: true, cacheable: false, summary: "Temporarily overloaded or in maintenance; check Retry-After." },
  { code: 504, phrase: "Gateway Timeout", retryable: true, cacheable: false, summary: "Upstream server failed to respond in time." }
];
function lookupHttpStatus(query) {
  const q = String(query ?? "").trim().toLowerCase();
  if (!q) return HTTP_STATUS_CODES;
  const num = Number(q);
  if (!Number.isNaN(num) && Number.isInteger(num)) {
    const exact = HTTP_STATUS_CODES.filter((s) => s.code === num);
    if (exact.length) return exact;
    return HTTP_STATUS_CODES.filter((s) => String(s.code).startsWith(q));
  }
  return HTTP_STATUS_CODES.filter(
    (s) => String(s.code).includes(q) || s.phrase.toLowerCase().includes(q) || s.summary.toLowerCase().includes(q)
  );
}
var SECURITY_CHECKS = [
  { key: "strict-transport-security", weight: 20, label: "HSTS", fix: "Strict-Transport-Security: max-age=31536000; includeSubDomains" },
  { key: "content-security-policy", weight: 25, label: "CSP", fix: "Content-Security-Policy: default-src 'self'; object-src 'none'" },
  { key: "x-content-type-options", weight: 15, label: "NoSniff", fix: "X-Content-Type-Options: nosniff" },
  { key: "x-frame-options", weight: 12, label: "Frame Guard", fix: "X-Frame-Options: DENY" },
  { key: "referrer-policy", weight: 10, label: "Referrer Policy", fix: "Referrer-Policy: strict-origin-when-cross-origin" },
  { key: "permissions-policy", weight: 10, label: "Permissions Policy", fix: "Permissions-Policy: camera=(), microphone=(), geolocation=()" },
  { key: "cross-origin-opener-policy", weight: 8, label: "COOP", fix: "Cross-Origin-Opener-Policy: same-origin" }
];
function auditSecurityHeaders(rawText) {
  const headers = /* @__PURE__ */ new Map();
  for (const line of String(rawText ?? "").split(/\r?\n/)) {
    const idx = line.indexOf(":");
    if (idx <= 0) continue;
    const k = line.slice(0, idx).trim().toLowerCase();
    const v = line.slice(idx + 1).trim();
    if (k && !k.startsWith("http/")) headers.set(k, v);
  }
  let score = 0;
  const findings = [];
  for (const chk of SECURITY_CHECKS) {
    const val = headers.get(chk.key);
    if (val) {
      score += chk.weight;
      findings.push({ header: chk.key, status: "pass", value: val, weight: chk.weight });
    } else {
      findings.push({ header: chk.key, status: "missing", fix: chk.fix, weight: chk.weight });
    }
  }
  const leaks = [];
  for (const leaky of ["server", "x-powered-by", "x-aspnet-version"]) {
    if (headers.has(leaky)) {
      leaks.push(`${leaky}: ${headers.get(leaky)}`);
      score = Math.max(0, score - 5);
    }
  }
  const grade = score >= 92 ? "A+" : score >= 80 ? "A" : score >= 65 ? "B" : score >= 50 ? "C" : score >= 30 ? "D" : "F";
  return { score, grade, headerCount: headers.size, findings, leaks };
}
function buildCorsHeaders({
  origin = "https://app.example.com",
  methods = ["GET", "POST", "OPTIONS"],
  headers = ["Content-Type", "Authorization"],
  credentials = false,
  maxAge = 600
} = {}) {
  const cleanOrigin = String(origin || "*").trim();
  const warnings = [];
  if (cleanOrigin === "*" && credentials) {
    warnings.push('Spec conflict: Access-Control-Allow-Origin cannot be "*" when Access-Control-Allow-Credentials is true.');
  }
  const lines = [
    `Access-Control-Allow-Origin: ${cleanOrigin}`,
    `Access-Control-Allow-Methods: ${methods.join(", ")}`,
    `Access-Control-Allow-Headers: ${headers.join(", ")}`,
    `Access-Control-Max-Age: ${Number(maxAge) || 600}`
  ];
  if (credentials) lines.push("Access-Control-Allow-Credentials: true");
  if (cleanOrigin !== "*") lines.push("Vary: Origin");
  return { lines, text: lines.join("\n"), warnings };
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-http-status-headers";
var TAB_KIND = "http-status-headers";
var inject = ["slots"];
var SAMPLE_HEADERS = `HTTP/2 200
content-type: application/json
server: nginx/1.25.0
x-content-type-options: nosniff
strict-transport-security: max-age=31536000; includeSubDomains`;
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
function ServerShieldIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "3", y: "4", width: "18", height: "6", rx: "1.5" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "3", y: "14", width: "18", height: "6", rx: "1.5" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "7", cy: "7", r: "1", fill: "currentColor" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "7", cy: "17", r: "1", fill: "currentColor" })
  ] });
}
function HttpRefPanel({ onClose }) {
  const [tab, setTab] = (0, import_react.useState)("status");
  const [query, setQuery] = (0, import_react.useState)("");
  const [rawHeaders, setRawHeaders] = (0, import_react.useState)(SAMPLE_HEADERS);
  const [origin, setOrigin] = (0, import_react.useState)("https://app.example.com");
  const [credentials, setCredentials] = (0, import_react.useState)(true);
  const [notice, setNotice] = (0, import_react.useState)("");
  const codes = (0, import_react.useMemo)(() => lookupHttpStatus(query), [query]);
  const audit = (0, import_react.useMemo)(() => auditSecurityHeaders(rawHeaders), [rawHeaders]);
  const cors = (0, import_react.useMemo)(() => buildCorsHeaders({ origin, credentials }), [origin, credentials]);
  const copyText = async (txt, msg) => {
    try {
      await navigator.clipboard.writeText(txt);
      setNotice(msg);
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ht-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ht-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "HTTP Status & Headers" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ht-row", children: [
        ["status", "audit", "cors"].map((t) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: tab === t ? "ht-primary" : "", onClick: () => setTab(t), children: t.toUpperCase() }, t)),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    tab === "status" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "text", value: query, onChange: (e) => setQuery(e.target.value), placeholder: "Search code (e.g. 429, 308) or keyword (redirect, rate)" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ht-list", children: codes.map((s) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ht-item", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: s.code }),
        " ",
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: s.phrase }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", { children: s.summary })
      ] }, s.code)) })
    ] }),
    tab === "audit" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 5, value: rawHeaders, onChange: (e) => setRawHeaders(e.target.value), spellCheck: false }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ht-stats", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("strong", { children: [
          "Grade: ",
          audit.grade,
          " (",
          audit.score,
          "/100)"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
          "Headers parsed: ",
          audit.headerCount
        ] }),
        audit.leaks.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "ht-warn", children: [
          "Leaks: ",
          audit.leaks.join(", ")
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ht-list", children: audit.findings.map((f) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: `ht-item ${f.status === "pass" ? "is-ok" : "is-miss"}`, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: f.status === "pass" ? "PASS" : "MISS" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: f.header }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", { children: f.status === "pass" ? f.value : f.fix })
      ] }, f.header)) })
    ] }),
    tab === "cors" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ht-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "text", value: origin, onChange: (e) => setOrigin(e.target.value), placeholder: "Allowed origin" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { className: "ht-chk", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked: credentials, onChange: (e) => setCredentials(e.target.checked) }),
          "Credentials"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "ht-primary", onClick: () => copyText(cors.text, "Copied CORS headers."), children: "Copy" })
      ] }),
      cors.warnings.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ht-warnbox", children: cors.warnings.join(" ") }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "ht-pre", children: cors.text })
    ] }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ht-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ht-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ht-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(HttpRefPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "ht-tbtn", title: "HTTP Status Reference, Security Header Auditor & CORS Builder", "aria-label": "HTTP Reference", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ServerShieldIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = '.ht-tbtn {\n  display: inline-flex; align-items: center; justify-content: center;\n  width: 28px; height: 28px; border: 0; border-radius: 6px;\n  background: transparent; color: inherit; cursor: pointer;\n}\n.ht-tbtn:hover { background: rgba(128,128,128,.16); }\n.ht-mask {\n  position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;\n  background: rgba(10,12,18,.56); backdrop-filter: blur(2px);\n}\n.ht-modal {\n  width: min(740px, 94vw); max-height: 86vh; overflow: auto; border-radius: 12px;\n  background: var(--bg-primary, #14171f); color: var(--text-primary, #e7eaf0);\n  border: 1px solid rgba(148,163,184,.25); padding: 14px;\n}\n.ht-panel { display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; }\n.ht-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }\n.ht-row { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }\n.ht-chk { display: inline-flex; align-items: center; gap: 4px; font-size: 11.5px; }\n.ht-panel input[type="text"], .ht-panel textarea {\n  width: 100%; box-sizing: border-box; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n  font-size: 12px; padding: 6px 8px; border-radius: 6px; border: 1px solid rgba(148,163,184,.28);\n  background: rgba(15,23,42,.38); color: inherit;\n}\n.ht-row input[type="text"] { flex: 1; min-width: 180px; }\n.ht-panel button {\n  border: 1px solid rgba(148,163,184,.3); border-radius: 6px; padding: 3px 9px;\n  background: rgba(148,163,184,.12); color: inherit; cursor: pointer; font-size: 12px;\n}\n.ht-panel button.ht-primary { background: #2563eb; border-color: #2563eb; color: #fff; }\n.ht-stats { display: flex; flex-wrap: wrap; gap: 10px; font-size: 12px; }\n.ht-warn { color: #f59e0b; }\n.ht-warnbox { padding: 6px 8px; border-radius: 6px; background: rgba(245,158,11,.15); color: #fbbf24; font-size: 11.5px; }\n.ht-list { display: flex; flex-direction: column; gap: 4px; max-height: 280px; overflow: auto; }\n.ht-item {\n  display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px;\n  padding: 5px 8px; border-radius: 6px; background: rgba(148,163,184,.08); font-size: 12px;\n}\n.ht-item small { opacity: .8; width: 100%; font-size: 11px; }\n.ht-item.is-ok { border-left: 3px solid #22c55e; }\n.ht-item.is-miss { border-left: 3px solid #f59e0b; }\n.ht-pre {\n  margin: 0; padding: 9px; border-radius: 8px;\n  background: rgba(15,23,42,.5); border: 1px solid rgba(148,163,184,.2);\n  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.5px;\n}\n.ht-notice { font-size: 11.5px; color: #38bdf8; }\n';
    document.head.appendChild(style);
    return () => style.remove();
  }, "http-status-headers: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "HTTP Ref",
      guide: [{ id: "http-status-headers", order: 53, title: () => "HTTP Status & Headers", description: () => "RFC status lookup, response security header grader & CORS builder", icon: ServerShieldIcon }]
    });
  }, "http-status-headers: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(HttpRefPanel, {})
  )), "http-status-headers: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "http-status-headers-modal", order: 75, inject: () => ({ store }) },
    ModalHost
  )), "http-status-headers: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "http-status-headers-trigger", order: 48, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "http-status-headers: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

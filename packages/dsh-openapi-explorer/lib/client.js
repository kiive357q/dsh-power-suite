window.__ModuleLoader__.load({id:"dsh-openapi-explorer",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/openapi-core.mjs
var HTTP_METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];
function parseOpenApiSpec(input) {
  const spec = typeof input === "string" ? JSON.parse(input) : input;
  if (!spec || typeof spec !== "object" || !spec.openapi && !spec.swagger) {
    throw new Error("Not a valid OpenAPI 3.x or Swagger 2.0 JSON document");
  }
  const title = spec.info?.title || "Untitled API";
  const version = spec.info?.version || "0.0.0";
  const baseUrl = spec.servers?.[0]?.url || (spec.host ? `${spec.schemes?.[0] || "https"}://${spec.host}${spec.basePath || ""}` : "http://127.0.0.1:8000");
  const endpoints = [];
  for (const [path, pathItem] of Object.entries(spec.paths || {})) {
    if (!pathItem || typeof pathItem !== "object") continue;
    const sharedParams = Array.isArray(pathItem.parameters) ? pathItem.parameters : [];
    for (const method of HTTP_METHODS) {
      const op = pathItem[method];
      if (!op || typeof op !== "object") continue;
      const params = [...sharedParams, ...Array.isArray(op.parameters) ? op.parameters : []].map((p) => ({
        name: p.name || "",
        in: p.in || "query",
        required: Boolean(p.required)
      }));
      const hasJsonBody = Boolean(op.requestBody?.content?.["application/json"]) || params.some((p) => p.in === "body");
      endpoints.push({
        id: `${method.toUpperCase()} ${path}`,
        method: method.toUpperCase(),
        path,
        summary: op.summary || op.operationId || "",
        tags: Array.isArray(op.tags) && op.tags.length ? op.tags : ["default"],
        params,
        hasJsonBody,
        responses: Object.keys(op.responses || {})
      });
    }
  }
  return {
    specVersion: spec.openapi || spec.swagger,
    title,
    version,
    baseUrl: baseUrl.replace(/\/+$/, ""),
    endpointCount: endpoints.length,
    endpoints
  };
}
function buildEndpointSnippets(ep, baseUrl = "http://127.0.0.1:8000") {
  const url = `${baseUrl.replace(/\/+$/, "")}${ep.path}`;
  const curlParts = [`curl -X ${ep.method} ${JSON.stringify(url)}`];
  if (ep.hasJsonBody) {
    curlParts.push(`-H "Content-Type: application/json"`);
    curlParts.push(`-d '{}'`);
  }
  const curl = curlParts.join(" \\\n  ");
  const fetchSnippet = ep.hasJsonBody ? `const res = await fetch(${JSON.stringify(url)}, {
  method: ${JSON.stringify(ep.method)},
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({}),
});
const data = await res.json();` : `const res = await fetch(${JSON.stringify(url)}, { method: ${JSON.stringify(ep.method)} });
const data = await res.json();`;
  return { curl, fetch: fetchSnippet };
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-openapi-explorer";
var TAB_KIND = "openapi-explorer";
var inject = ["slots"];
var SAMPLE_SPEC = JSON.stringify({
  openapi: "3.0.3",
  info: { title: "Win-AI-Gateway API", version: "0.2.0" },
  servers: [{ url: "http://127.0.0.1:4000" }],
  paths: {
    "/sys/health": { get: { tags: ["system"], summary: "Gateway health & hardware tiers", responses: { "200": {} } } },
    "/v1/chat/completions": { post: { tags: ["openai"], summary: "Chat completion inference", requestBody: { content: { "application/json": {} } }, responses: { "200": {}, "403": {} } } },
    "/v1/embeddings": { post: { tags: ["openai"], summary: "Generate embeddings", requestBody: { content: { "application/json": {} } }, responses: { "200": {} } } }
  }
}, null, 2);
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
function ApiIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M4 12h16M12 4l8 8-8 8" }) });
}
function OpenApiPanel({ onClose }) {
  const [file, setFile] = (0, import_react.useState)("");
  const [raw, setRaw] = (0, import_react.useState)(SAMPLE_SPEC);
  const [query, setQuery] = (0, import_react.useState)("");
  const [selectedId, setSelectedId] = (0, import_react.useState)("");
  const [showRaw, setShowRaw] = (0, import_react.useState)(false);
  const [notice, setNotice] = (0, import_react.useState)("");
  const parsed = (0, import_react.useMemo)(() => {
    try {
      return { ok: true, ...parseOpenApiSpec(raw) };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }, [raw]);
  const filtered = (0, import_react.useMemo)(() => {
    if (!parsed.ok) return [];
    const q = query.trim().toLowerCase();
    if (!q) return parsed.endpoints;
    return parsed.endpoints.filter((e) => `${e.method} ${e.path} ${e.summary} ${e.tags.join(" ")}`.toLowerCase().includes(q));
  }, [parsed, query]);
  const active = filtered.find((e) => e.id === selectedId) || filtered[0] || null;
  const snippets = active && parsed.ok ? buildEndpointSnippets(active, parsed.baseUrl) : null;
  const loadFile = async () => {
    if (!file.trim()) return;
    const r = await fetch(`/openapi-api/read?file=${encodeURIComponent(file.trim())}`).then((x) => x.json());
    if (r.ok) {
      setRaw(r.raw);
      setNotice(`Loaded ${r.title} (${r.endpointCount} endpoints).`);
    } else {
      setNotice(r.error || "Read failed");
    }
  };
  const copy = async (txt, msg) => {
    try {
      await navigator.clipboard.writeText(txt);
      setNotice(msg);
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "oae-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "oae-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "OpenAPI Explorer" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "oae-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: () => setShowRaw((v) => !v), children: showRaw ? "Endpoints" : "Edit JSON" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "oae-row", style: { marginBottom: 6 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "oae-input", value: file, onChange: (e) => setFile(e.target.value), placeholder: "Optional path to openapi.json..." }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "oae-primary", onClick: loadFile, children: "Load" })
    ] }),
    showRaw ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 10, value: raw, onChange: (e) => setRaw(e.target.value), spellCheck: false }) : !parsed.ok ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "oae-err", children: parsed.error }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "oae-meta", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: parsed.title }),
        " v",
        parsed.version,
        " \xB7 ",
        parsed.endpointCount,
        " endpoint(s) \xB7 ",
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: parsed.baseUrl })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "oae-input", style: { width: "100%", marginBottom: 6 }, value: query, onChange: (e) => setQuery(e.target.value), placeholder: "Filter endpoints..." }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "oae-list", children: filtered.map((ep) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", { type: "button", className: `oae-item ${active?.id === ep.id ? "active" : ""}`, onClick: () => setSelectedId(ep.id), children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: `oae-m m-${ep.method.toLowerCase()}`, children: ep.method }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: ep.path })
      ] }, ep.id)) }),
      active && snippets && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "oae-detail", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "oae-head", style: { marginBottom: 4 }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("strong", { children: [
            active.method,
            " ",
            active.path
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "oae-row", children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: () => copy(snippets.curl, "Copied cURL."), children: "Copy cURL" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: () => copy(snippets.fetch, "Copied fetch()."), children: "Copy fetch" })
          ] })
        ] }),
        active.summary && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "oae-meta", children: active.summary }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "oae-pre", children: snippets.curl })
      ] })
    ] }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "oae-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "oae-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "oae-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(OpenApiPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "oae-tbtn", title: "OpenAPI / Swagger Explorer", "aria-label": "OpenAPI Explorer", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ApiIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".oae-panel { padding:12px; color:#e6edf8; font:12px/1.5 system-ui,-apple-system,sans-serif; }\n.oae-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }\n.oae-row { display:flex; align-items:center; gap:6px; }\n.oae-input, .oae-panel textarea { background:#0e1524; color:#e6edf8; border:1px solid #ffffff28; border-radius:6px; padding:5px 8px; font:11px/1.45 ui-monospace,Consolas,monospace; box-sizing:border-box; }\n.oae-input { flex:1; }\n.oae-panel textarea { width:100%; resize:vertical; }\n.oae-panel button { padding:4px 8px; border-radius:6px; border:1px solid #ffffff24; background:#192338; color:#e6edf8; cursor:pointer; font-size:11px; }\n.oae-primary { background:#2563eb33!important; border-color:#60a5fa88!important; color:#bfdbfe!important; }\n.oae-meta { font-size:11px; color:#9eb0cf; margin-bottom:6px; }\n.oae-list { display:flex; flex-direction:column; gap:4px; max-height:160px; overflow-y:auto; margin-bottom:8px; }\n.oae-item { display:flex; align-items:center; gap:8px; text-align:left; padding:5px 8px!important; border:1px solid #ffffff16!important; background:#121928!important; }\n.oae-item.active { border-color:#60a5fa88!important; background:#182640!important; }\n.oae-m { font-weight:700; font-size:10px; min-width:44px; text-align:center; padding:1px 4px; border-radius:4px; background:#1e293b; color:#93c5fd; }\n.oae-m.m-post { color:#86efac; }\n.oae-m.m-delete { color:#fecaca; }\n.oae-detail { border-top:1px solid #ffffff1e; padding-top:8px; }\n.oae-pre { background:#0a0f1a; border:1px solid #ffffff1c; border-radius:6px; padding:8px; margin:6px 0 0; overflow:auto; white-space:pre-wrap; font:11px/1.45 ui-monospace,Consolas,monospace; }\n.oae-err { padding:8px; border-radius:6px; background:#35161e; color:#fecaca; }\n.oae-notice { margin-top:8px; padding:6px 8px; border-radius:6px; background:#1c2940; color:#93c5fd; font-size:11px; }\n.oae-mask { position:fixed; inset:0; z-index:9998; background:#00000070; display:grid; place-items:center; padding:16px; }\n.oae-modal { width:min(680px,100%); background:#0f1624; border:1px solid #2b3a59; border-radius:12px; box-shadow:0 16px 48px #000a; }\n.oae-tbtn { width:28px; height:28px; display:inline-grid; place-items:center; border:0; border-radius:6px; background:transparent; color:inherit; cursor:pointer; }\n.oae-tbtn:hover { background:#ffffff14; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "openapi-explorer: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "OpenAPI",
      guide: [{ id: "openapi-explorer", order: 43, title: () => "OpenAPI Explorer", description: () => "Offline OpenAPI 3.x / Swagger 2.0 endpoint browser & cURL/fetch generator", icon: ApiIcon }]
    });
  }, "openapi-explorer: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(OpenApiPanel, {})
  )), "openapi-explorer: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "openapi-explorer-modal", order: 65, inject: () => ({ store }) },
    ModalHost
  )), "openapi-explorer: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "openapi-explorer-trigger", order: 58, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "openapi-explorer: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

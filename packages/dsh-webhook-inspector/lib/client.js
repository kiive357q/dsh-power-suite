window.__ModuleLoader__.load({id:"dsh-webhook-inspector",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/webhook-core.mjs
function sanitizeChannel(raw) {
  const clean = String(raw || "default").trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32);
  return clean || "default";
}
function buildReplayCurl(event, targetUrl = "http://127.0.0.1:3000/webhook") {
  const parts = [`curl -X ${event.method || "POST"}`];
  const ct = event.headers?.["content-type"];
  if (ct) parts.push(`-H ${JSON.stringify(`Content-Type: ${ct}`)}`);
  for (const [k, v] of Object.entries(event.headers || {})) {
    if (k.startsWith("x-") && v !== "***REDACTED***") {
      parts.push(`-H ${JSON.stringify(`${k}: ${v}`)}`);
    }
  }
  if (event.rawBody) {
    parts.push(`--data-raw ${JSON.stringify(event.rawBody)}`);
  }
  parts.push(JSON.stringify(targetUrl));
  return parts.join(" \\\n  ");
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-webhook-inspector";
var TAB_KIND = "webhook-inspector";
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
function HookIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M18 16.98h-5.99c-1.1 0-1.95.94-2.48 1.9A4 4 0 0 1 2 17c.01-.7.2-1.4.57-2" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m6 17 3.13-5.78c.53-.97.1-2.18-.5-3.1a4 4 0 1 1 6.89-4.06" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m12 6 3.13 5.73C15.66 12.7 16.9 13 18 13a4 4 0 0 1 0 8" })
  ] });
}
function WebhookPanel({ onClose }) {
  const [channel, setChannel] = (0, import_react.useState)("default");
  const [events, setEvents] = (0, import_react.useState)([]);
  const [selectedId, setSelectedId] = (0, import_react.useState)("");
  const [secret, setSecret] = (0, import_react.useState)("");
  const [sigInput, setSigInput] = (0, import_react.useState)("");
  const [hmacRes, setHmacRes] = (0, import_react.useState)(null);
  const [notice, setNotice] = (0, import_react.useState)("");
  const safeCh = sanitizeChannel(channel);
  const inboxUrl = typeof window !== "undefined" ? `${window.location.origin}/webhook-inbox/${safeCh}` : `/webhook-inbox/${safeCh}`;
  const load = (0, import_react.useCallback)(async () => {
    try {
      const r = await fetch(`/webhook-inspector-api/events?channel=${encodeURIComponent(safeCh)}`).then((x) => x.json());
      if (r.ok) {
        setEvents(r.events || []);
        if (!selectedId && r.events?.length) setSelectedId(r.events[0].id);
      }
    } catch {
    }
  }, [safeCh, selectedId]);
  (0, import_react.useEffect)(() => {
    load();
    const timer = setInterval(load, 2500);
    return () => clearInterval(timer);
  }, [load]);
  const sendTest = async () => {
    await fetch(`/webhook-inbox/${safeCh}?source=self-test`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Demo-Event": "ping" },
      body: JSON.stringify({ event: "webhook.ping", channel: safeCh, ts: (/* @__PURE__ */ new Date()).toISOString() })
    });
    setNotice("Sent local test webhook.");
    await load();
  };
  const clearAll = async () => {
    await fetch(`/webhook-inspector-api/events?channel=${encodeURIComponent(safeCh)}`, { method: "DELETE" });
    setSelectedId("");
    setHmacRes(null);
    setNotice(`Cleared channel "${safeCh}".`);
    await load();
  };
  const active = events.find((e) => e.id === selectedId) || events[0] || null;
  const verifySig = async (e) => {
    e.preventDefault();
    if (!active) return;
    const r = await fetch("/webhook-inspector-api/verify-hmac", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ payload: active.rawBody, secret, signature: sigInput })
    }).then((x) => x.json());
    setHmacRes(r);
  };
  const copyText = async (txt, msg) => {
    try {
      await navigator.clipboard.writeText(txt);
      setNotice(msg);
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "whi-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "whi-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Webhook Inspector" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "whi-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "whi-primary", onClick: sendTest, children: "Send Ping" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: clearAll, children: "Clear" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "whi-row", style: { marginBottom: 6 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "whi-input", value: channel, onChange: (e) => setChannel(e.target.value), placeholder: "channel name" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: () => copyText(inboxUrl, "Copied inbox URL."), children: "Copy URL" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { className: "whi-url", children: inboxUrl }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "whi-list", children: [
      !events.length && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", { className: "whi-muted", children: [
        "Listening for requests on /webhook-inbox/",
        safeCh,
        "..."
      ] }),
      events.map((ev) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", { type: "button", className: `whi-item ${active?.id === ev.id ? "active" : ""}`, onClick: () => {
        setSelectedId(ev.id);
        setHmacRes(null);
      }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: ev.method }),
          " #",
          ev.id,
          " \xB7 ",
          ev.bytes,
          "B"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", { children: ev.ts.slice(11, 19) })
      ] }, ev.id))
    ] }),
    active && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "whi-detail", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "whi-head", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("small", { children: [
          "#",
          active.id,
          " \xB7 ",
          active.method,
          " (",
          active.bytes,
          "B)"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: () => copyText(buildReplayCurl(active), "Copied cURL replay command."), children: "Copy cURL" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "whi-pre", children: active.parsedJson ? JSON.stringify(active.parsedJson, null, 2) : active.rawBody || "(empty body)" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("details", { className: "whi-details", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("summary", { children: [
          "Headers (",
          Object.keys(active.headers || {}).length,
          ")"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "whi-pre", children: JSON.stringify(active.headers, null, 2) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", { className: "whi-hmac", onSubmit: verifySig, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", { children: "HMAC-SHA256 Verifier" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "whi-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "whi-input", value: secret, onChange: (e) => setSecret(e.target.value), placeholder: "Signing secret" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "whi-input", value: sigInput, onChange: (e) => setSigInput(e.target.value), placeholder: "sha256=..." }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "submit", children: "Verify" })
        ] }),
        hmacRes && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: `whi-badge ${hmacRes.valid ? "ok" : "bad"}`, children: hmacRes.valid ? "VALID HMAC-SHA256" : `MISMATCH (expected ${hmacRes.expected?.slice(0, 22)}...)` })
      ] })
    ] }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "whi-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "whi-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "whi-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(WebhookPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "whi-tbtn", title: "Webhook Inspector", "aria-label": "Webhook Inspector", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(HookIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".whi-panel { padding:12px; color:#e6edf8; font:12px/1.5 system-ui,-apple-system,sans-serif; }\n.whi-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }\n.whi-row { display:flex; align-items:center; gap:6px; }\n.whi-input { flex:1; min-width:0; background:#0e1524; color:#e6edf8; border:1px solid #ffffff28; border-radius:6px; padding:5px 8px; font:inherit; }\n.whi-panel button { padding:4px 8px; border-radius:6px; border:1px solid #ffffff24; background:#192338; color:#e6edf8; cursor:pointer; font-size:11px; }\n.whi-primary { background:#2563eb33!important; border-color:#60a5fa88!important; color:#bfdbfe!important; }\n.whi-url { display:block; font-size:10px; color:#93c5fd; background:#0b1220; border:1px solid #ffffff16; border-radius:6px; padding:4px 7px; margin-bottom:8px; word-break:break-all; }\n.whi-list { display:flex; flex-direction:column; gap:4px; max-height:130px; overflow-y:auto; margin-bottom:8px; }\n.whi-item { display:flex; justify-content:space-between; align-items:center; padding:5px 8px!important; border:1px solid #ffffff16!important; background:#121928!important; }\n.whi-item.active { border-color:#60a5fa88!important; background:#182640!important; }\n.whi-detail { border-top:1px solid #ffffff1f; padding-top:8px; display:flex; flex-direction:column; gap:6px; }\n.whi-pre { background:#0a0f1a; border:1px solid #ffffff1c; border-radius:6px; padding:8px; margin:0; max-height:160px; overflow:auto; white-space:pre-wrap; font:11px/1.45 ui-monospace,Consolas,monospace; }\n.whi-details summary { cursor:pointer; color:#93a6c8; font-size:11px; }\n.whi-hmac { display:flex; flex-direction:column; gap:5px; padding:7px; border-radius:6px; background:#111a2c; border:1px solid #ffffff16; }\n.whi-badge { font-size:11px; padding:4px 7px; border-radius:5px; }\n.whi-badge.ok { background:#122b22; color:#86efac; }\n.whi-badge.bad { background:#35161e; color:#fecaca; }\n.whi-muted { color:#93a6c8; font-size:11px; }\n.whi-notice { margin-top:8px; padding:6px 8px; border-radius:6px; background:#1c2940; color:#93c5fd; font-size:11px; }\n.whi-mask { position:fixed; inset:0; z-index:9998; background:#00000070; display:grid; place-items:center; padding:16px; }\n.whi-modal { width:min(660px,100%); background:#0f1624; border:1px solid #2b3a59; border-radius:12px; box-shadow:0 16px 48px #000a; }\n.whi-tbtn { width:28px; height:28px; display:inline-grid; place-items:center; border:0; border-radius:6px; background:transparent; color:inherit; cursor:pointer; }\n.whi-tbtn:hover { background:#ffffff14; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "webhook-inspector: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "Webhooks",
      guide: [{ id: "webhook-inspector", order: 26, title: () => "Webhook Inspector", description: () => "Local HTTP webhook inbox, payload viewer, HMAC-SHA256 verifier & cURL replay", icon: HookIcon }]
    });
  }, "webhook-inspector: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(WebhookPanel, {})
  )), "webhook-inspector: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "webhook-inspector-modal", order: 48, inject: () => ({ store }) },
    ModalHost
  )), "webhook-inspector: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "webhook-inspector-trigger", order: 75, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "webhook-inspector: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

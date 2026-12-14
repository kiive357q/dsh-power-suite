window.__ModuleLoader__.load({id:"dsh-crypto-codec-lab",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-crypto-codec-lab";
var TAB_KIND = "crypto-codec-lab";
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
function KeyIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "7.5", cy: "15.5", r: "5.5" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m21 2-9.6 9.6" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m15.5 7.5 3 3L22 7l-3-3" })
  ] });
}
function CryptoPanel({ onClose }) {
  const [tab, setTab] = (0, import_react.useState)("hash");
  const [text, setText] = (0, import_react.useState)("hello deepseek harness");
  const [hmacKey, setHmacKey] = (0, import_react.useState)("");
  const [hashRes, setHashRes] = (0, import_react.useState)(null);
  const [codecOut, setCodecOut] = (0, import_react.useState)("");
  const [genKind, setGenKind] = (0, import_react.useState)("password");
  const [genLen, setGenLen] = (0, import_react.useState)(28);
  const [genRes, setGenRes] = (0, import_react.useState)(null);
  const [notice, setNotice] = (0, import_react.useState)("");
  const runHash = async () => {
    const r = await fetch("/crypto-lab-api/hash", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, hmacSecret: hmacKey })
    }).then((x) => x.json());
    setHashRes(r);
  };
  const runCodec = async (op) => {
    const r = await fetch("/crypto-lab-api/codec", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, op })
    }).then((x) => x.json());
    setCodecOut(r.ok ? r.output : `Error: ${r.error}`);
  };
  const runGen = async () => {
    const r = await fetch("/crypto-lab-api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: genKind, length: Number(genLen) })
    }).then((x) => x.json());
    setGenRes(r);
  };
  const copy = async (val) => {
    try {
      await navigator.clipboard.writeText(val);
      setNotice("Copied to clipboard.");
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ccl-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ccl-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Crypto & Codec Lab" }),
      onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ccl-tabs", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", "aria-pressed": tab === "hash", onClick: () => setTab("hash"), children: "Hash / HMAC" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", "aria-pressed": tab === "codec", onClick: () => setTab("codec"), children: "Codecs" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", "aria-pressed": tab === "gen", onClick: () => setTab("gen"), children: "Secret Gen" })
    ] }),
    tab !== "gen" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 4, value: text, onChange: (e) => setText(e.target.value), placeholder: "Input text..." }),
    tab === "hash" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ccl-stack", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ccl-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "ccl-input", value: hmacKey, onChange: (e) => setHmacKey(e.target.value), placeholder: "Optional HMAC secret" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "ccl-primary", onClick: runHash, children: "Hash" })
      ] }),
      hashRes?.ok && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ccl-out", children: [
        Object.entries(hashRes.digests).map(([algo, hex]) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ccl-digest", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", { children: algo.toUpperCase() }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { onClick: () => copy(hex), title: "Click to copy", children: hex })
        ] }, algo)),
        hashRes.hmac && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ccl-digest", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", { children: "HMAC-SHA256" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { onClick: () => copy(hashRes.hmac.sha256), children: hashRes.hmac.sha256 })
        ] })
      ] })
    ] }),
    tab === "codec" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ccl-stack", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ccl-btns", children: [
        ["b64_enc", "B64 Enc"],
        ["b64_dec", "B64 Dec"],
        ["b64url_enc", "B64URL Enc"],
        ["b64url_dec", "B64URL Dec"],
        ["hex_enc", "Hex Enc"],
        ["hex_dec", "Hex Dec"],
        ["url_enc", "URL Enc"],
        ["url_dec", "URL Dec"]
      ].map(([op, label]) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: () => runCodec(op), children: label }, op)) }),
      codecOut && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ccl-out", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { children: codecOut }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: () => copy(codecOut), children: "Copy" })
      ] })
    ] }),
    tab === "gen" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ccl-stack", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ccl-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", { value: genKind, onChange: (e) => setGenKind(e.target.value), children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "password", children: "Password" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "uuid", children: "UUID v4" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "hex", children: "Hex Token" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "base64url", children: "Base64URL Token" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "number", className: "ccl-input", min: 8, max: 128, value: genLen, onChange: (e) => setGenLen(e.target.value) }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "ccl-primary", onClick: runGen, children: "Generate" })
      ] }),
      genRes?.ok && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ccl-out", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("small", { children: [
          "Entropy: ~",
          genRes.entropyBits,
          " bits (CSPRNG)"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { children: genRes.value }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: () => copy(genRes.value), children: "Copy Secret" })
      ] })
    ] }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ccl-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ccl-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ccl-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CryptoPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "ccl-tbtn", title: "Crypto & Codec Lab", "aria-label": "Crypto & Codec Lab", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(KeyIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = '.ccl-panel { padding:12px; color:#e6edf8; font:12px/1.5 system-ui,-apple-system,sans-serif; }\n.ccl-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }\n.ccl-row { display:flex; align-items:center; gap:6px; }\n.ccl-tabs { display:flex; gap:6px; margin-bottom:8px; }\n.ccl-tabs button[aria-pressed="true"], .ccl-primary { background:#2563eb33!important; border-color:#60a5fa88!important; color:#bfdbfe!important; }\n.ccl-panel button { padding:4px 8px; border-radius:6px; border:1px solid #ffffff24; background:#192338; color:#e6edf8; cursor:pointer; font-size:11px; }\n.ccl-input, .ccl-panel select, .ccl-panel textarea { background:#0e1524; color:#e6edf8; border:1px solid #ffffff28; border-radius:6px; padding:5px 8px; font:inherit; box-sizing:border-box; }\n.ccl-input { flex:1; min-width:0; }\n.ccl-panel textarea { width:100%; resize:vertical; margin-bottom:8px; font:11px/1.45 ui-monospace,Consolas,monospace; }\n.ccl-stack { display:flex; flex-direction:column; gap:8px; }\n.ccl-btns { display:flex; gap:5px; flex-wrap:wrap; }\n.ccl-out { background:#0a0f1a; border:1px solid #ffffff1c; border-radius:8px; padding:8px; display:flex; flex-direction:column; gap:6px; }\n.ccl-out pre { margin:0; white-space:pre-wrap; word-break:break-all; font:11px/1.45 ui-monospace,Consolas,monospace; }\n.ccl-digest { display:flex; flex-direction:column; gap:2px; }\n.ccl-digest small { color:#93a6c8; font-size:10px; }\n.ccl-digest code { font-size:11px; color:#93c5fd; word-break:break-all; cursor:pointer; }\n.ccl-notice { margin-top:8px; padding:6px 8px; border-radius:6px; background:#1c2940; color:#93c5fd; font-size:11px; }\n.ccl-mask { position:fixed; inset:0; z-index:9998; background:#00000070; display:grid; place-items:center; padding:16px; }\n.ccl-modal { width:min(580px,100%); background:#0f1624; border:1px solid #2b3a59; border-radius:12px; box-shadow:0 16px 48px #000a; }\n.ccl-tbtn { width:28px; height:28px; display:inline-grid; place-items:center; border:0; border-radius:6px; background:transparent; color:inherit; cursor:pointer; }\n.ccl-tbtn:hover { background:#ffffff14; }\n';
    document.head.appendChild(style);
    return () => style.remove();
  }, "crypto-codec-lab: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "Crypto Lab",
      guide: [{ id: "crypto-codec-lab", order: 28, title: () => "Crypto & Codec Lab", description: () => "Offline SHA-256/HMAC, Base64/Hex/URL codec & CSPRNG generator", icon: KeyIcon }]
    });
  }, "crypto-codec-lab: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CryptoPanel, {})
  )), "crypto-codec-lab: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "crypto-codec-lab-modal", order: 50, inject: () => ({ store }) },
    ModalHost
  )), "crypto-codec-lab: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "crypto-codec-lab-trigger", order: 73, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "crypto-codec-lab: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

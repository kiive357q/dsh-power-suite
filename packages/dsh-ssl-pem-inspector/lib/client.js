window.__ModuleLoader__.load({id:"dsh-ssl-pem-inspector",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/pem-browser.mjs
var PEM_RE = /-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/g;
function scanPemBlocks(rawPem) {
  const src = String(rawPem ?? "");
  const blocks = [];
  let hasPrivateKey = false;
  let m;
  while ((m = PEM_RE.exec(src)) !== null) {
    const label = m[1].trim();
    const b64 = m[2].replace(/\s+/g, "");
    const byteLength = Math.floor(b64.length * 3 / 4) - (b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0);
    const isPrivate = label.includes("PRIVATE KEY");
    if (isPrivate) hasPrivateKey = true;
    blocks.push({
      label,
      isPrivate,
      byteLength: Math.max(0, byteLength),
      pem: isPrivate ? null : m[0]
    });
  }
  return { count: blocks.length, hasPrivateKey, blocks };
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-ssl-pem-inspector";
var TAB_KIND = "ssl-pem-inspector";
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
function CertIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "3", y: "4", width: "18", height: "14", rx: "2" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "12", cy: "11", r: "2.5" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M10.5 13.5L9 20l3-1.5L15 20l-1.5-6.5" })
  ] });
}
function SslPemPanel({ onClose }) {
  const [pem, setPem] = (0, import_react.useState)("");
  const [filePath, setFilePath] = (0, import_react.useState)("");
  const [decoded, setDecoded] = (0, import_react.useState)(null);
  const [err, setErr] = (0, import_react.useState)("");
  const quick = (0, import_react.useMemo)(() => scanPemBlocks(pem), [pem]);
  const inspectServer = async (useFile) => {
    setErr("");
    try {
      const resp = await fetch("/ssl-pem-api/inspect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(useFile ? { file: filePath } : { pem })
      });
      const json = await resp.json();
      if (!json.ok) throw new Error(json.error || "Inspect failed");
      setDecoded(json);
    } catch (e) {
      setErr(e.message);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "pem-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "pem-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "SSL / PEM Inspector" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "pem-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "pem-primary", onClick: () => inspectServer(false), children: "Decode PEM" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "pem-row", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "text", value: filePath, onChange: (e) => setFilePath(e.target.value), placeholder: "Local cert path (e.g. ./certs/fullchain.pem)" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: () => inspectServer(true), children: "Read File" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
      "textarea",
      {
        rows: 5,
        value: pem,
        onChange: (e) => setPem(e.target.value),
        placeholder: "Paste -----BEGIN CERTIFICATE----- or -----BEGIN PUBLIC KEY----- block...",
        spellCheck: false
      }
    ),
    quick.hasPrivateKey && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "pem-danger", children: "WARNING: PRIVATE KEY block detected! Never paste production private keys into chat." }),
    quick.count > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "pem-meta", children: [
      "Blocks detected locally: ",
      quick.blocks.map((b, i) => `${b.label} (${b.byteLength}B)`).join(" \xB7 ")
    ] }),
    err && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "pem-danger", children: err }),
    decoded && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "pem-list", children: [
      decoded.certs.map((c, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: `pem-card st-${c.status}`, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "pem-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("strong", { children: [
            "Cert #",
            i + 1
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
            c.status.toUpperCase(),
            " (",
            c.daysRemaining,
            "d)"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
            c.keyType,
            c.keySize ? ` ${c.keySize}` : ""
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: "Subject:" }),
          " ",
          c.subject.replace(/\n/g, ", ")
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: "Issuer:" }),
          " ",
          c.issuer.replace(/\n/g, ", ")
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: "Valid:" }),
          " ",
          c.validFrom,
          " \u2192 ",
          c.validTo
        ] }),
        c.subjectAltName && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: "SANs:" }),
          " ",
          c.subjectAltName
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: "SHA-256:" }),
          " ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: c.fingerprint256 })
        ] })
      ] }, i)),
      decoded.publicKeys.map((pk, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "pem-card", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: pk.label }),
        ": ",
        pk.keyType,
        " (",
        pk.byteLength,
        "B)"
      ] }, `pk-${i}`))
    ] })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "pem-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "pem-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SslPemPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "pem-tbtn", title: "Offline X.509 SSL/TLS PEM Certificate Inspector", "aria-label": "SSL PEM Inspector", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CertIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".pem-tbtn {\n  display: inline-flex; align-items: center; justify-content: center;\n  width: 28px; height: 28px; border: 0; border-radius: 6px;\n  background: transparent; color: inherit; cursor: pointer;\n}\n.pem-tbtn:hover { background: rgba(128,128,128,.16); }\n.pem-mask {\n  position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;\n  background: rgba(10,12,18,.56); backdrop-filter: blur(2px);\n}\n.pem-modal {\n  width: min(740px, 94vw); max-height: 86vh; overflow: auto; border-radius: 12px;\n  background: var(--bg-primary, #14171f); color: var(--text-primary, #e7eaf0);\n  border: 1px solid rgba(148,163,184,.25); padding: 14px;\n}\n.pem-panel { display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; }\n.pem-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }\n.pem-row { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }\n.pem-panel input, .pem-panel textarea {\n  width: 100%; box-sizing: border-box; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n  font-size: 12px; padding: 7px 8px; border-radius: 6px; border: 1px solid rgba(148,163,184,.28);\n  background: rgba(15,23,42,.38); color: inherit;\n}\n.pem-row input { flex: 1; min-width: 180px; }\n.pem-panel button {\n  border: 1px solid rgba(148,163,184,.3); border-radius: 6px; padding: 3px 9px;\n  background: rgba(148,163,184,.12); color: inherit; cursor: pointer; font-size: 12px;\n}\n.pem-panel button.pem-primary { background: #2563eb; border-color: #2563eb; color: #fff; }\n.pem-meta { font-size: 11.5px; opacity: .82; }\n.pem-danger { padding: 7px 9px; border-radius: 6px; background: rgba(239,68,68,.16); color: #fca5a5; font-size: 12px; }\n.pem-list { display: flex; flex-direction: column; gap: 8px; }\n.pem-card {\n  display: flex; flex-direction: column; gap: 4px; padding: 8px 10px; border-radius: 8px;\n  background: rgba(148,163,184,.08); font-size: 11.5px; word-break: break-all;\n}\n.pem-card.st-valid { border-left: 3px solid #22c55e; }\n.pem-card.st-expiring_soon { border-left: 3px solid #f59e0b; }\n.pem-card.st-expired { border-left: 3px solid #ef4444; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "ssl-pem-inspector: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "SSL / PEM",
      guide: [{ id: "ssl-pem-inspector", order: 62, title: () => "SSL / PEM Inspector", description: () => "Offline X.509 certificate expiry, SANs, SHA-256 & private-key guard", icon: CertIcon }]
    });
  }, "ssl-pem-inspector: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SslPemPanel, {})
  )), "ssl-pem-inspector: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "ssl-pem-inspector-modal", order: 84, inject: () => ({ store }) },
    ModalHost
  )), "ssl-pem-inspector: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "ssl-pem-inspector-trigger", order: 39, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "ssl-pem-inspector: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

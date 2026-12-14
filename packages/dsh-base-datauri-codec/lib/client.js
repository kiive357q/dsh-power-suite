window.__ModuleLoader__.load({id:"dsh-base-datauri-codec",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/codec-core.mjs
var encoder = new TextEncoder();
var decoder = new TextDecoder();
function toHexDump(text, bytesPerRow = 16) {
  const bytes = encoder.encode(String(text ?? ""));
  const lines = [];
  for (let offset = 0; offset < bytes.length; offset += bytesPerRow) {
    const slice = bytes.slice(offset, offset + bytesPerRow);
    const addr = offset.toString(16).padStart(8, "0");
    const hexParts = [];
    for (let i = 0; i < bytesPerRow; i++) {
      hexParts.push(i < slice.length ? slice[i].toString(16).padStart(2, "0") : "  ");
    }
    const ascii = Array.from(slice, (b) => b >= 32 && b <= 126 ? String.fromCharCode(b) : ".").join("");
    lines.push(`${addr}: ${hexParts.join(" ")}  |${ascii}|`);
  }
  return { byteLength: bytes.length, dump: lines.join("\n") };
}
var HTML_ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
var HTML_NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\xA0", copy: "\xA9" };
function escapeHtmlEntities(str) {
  return String(str ?? "").replace(/[&<>"']/g, (ch) => HTML_ESC[ch]);
}
function unescapeHtmlEntities(str) {
  return String(str ?? "").replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (full, body) => {
    if (body.startsWith("#x") || body.startsWith("#X")) {
      const cp = parseInt(body.slice(2), 16);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : full;
    }
    if (body.startsWith("#")) {
      const cp = parseInt(body.slice(1), 10);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : full;
    }
    return Object.prototype.hasOwnProperty.call(HTML_NAMED, body) ? HTML_NAMED[body] : full;
  });
}
function bytesToBase64(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}
function base64ToBytes(b64) {
  const bin = atob(b64.replace(/\s+/g, ""));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function encodeDataUri(text, mime = "text/plain;charset=utf-8", asBase64 = true) {
  const s = String(text ?? "");
  if (asBase64) {
    return `data:${mime};base64,${bytesToBase64(encoder.encode(s))}`;
  }
  return `data:${mime},${encodeURIComponent(s)}`;
}
function inspectDataUri(uri) {
  const m = /^data:([^,]*),(.*)$/s.exec(String(uri ?? "").trim());
  if (!m) throw new Error("Not a valid data: URI");
  const meta = m[1];
  const payload = m[2];
  const isBase64 = /;base64$/i.test(meta);
  const mime = (isBase64 ? meta.slice(0, -7) : meta) || "text/plain;charset=US-ASCII";
  const bytes = isBase64 ? base64ToBytes(payload) : encoder.encode(decodeURIComponent(payload));
  const isTextLike = /^(text\/|application\/(?:json|xml|javascript)|image\/svg\+xml)/i.test(mime);
  return {
    mime,
    isBase64,
    byteLength: bytes.length,
    decodedText: isTextLike ? decoder.decode(bytes) : null
  };
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-base-datauri-codec";
var TAB_KIND = "base-datauri-codec";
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
function BinaryIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "4", y: "4", width: "6", height: "7", rx: "1" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "14", y: "13", width: "6", height: "7", rx: "1" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M16 4v7M6 13v7" })
  ] });
}
function CodecLabPanel({ onClose }) {
  const [tab, setTab] = (0, import_react.useState)("hex");
  const [input, setInput] = (0, import_react.useState)("Hello DSH \u{1F680} UTF-8");
  const [mime, setMime] = (0, import_react.useState)("text/plain;charset=utf-8");
  const [dataUriInput, setDataUriInput] = (0, import_react.useState)("data:application/json;base64,eyJvayI6dHJ1ZX0=");
  const hex = (0, import_react.useMemo)(() => toHexDump(input), [input]);
  const encodedUri = (0, import_react.useMemo)(() => encodeDataUri(input, mime, true), [input, mime]);
  const parsedUri = (0, import_react.useMemo)(() => {
    try {
      return { ok: true, data: inspectDataUri(dataUriInput) };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }, [dataUriInput]);
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "cod-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "cod-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Hex, Entity & Data-URI" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "cod-row", children: [
        ["hex", "html", "datauri"].map((t) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: tab === t ? "cod-primary" : "", onClick: () => setTab(t), children: t.toUpperCase() }, t)),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    tab === "hex" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 3, value: input, onChange: (e) => setInput(e.target.value), spellCheck: false }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "cod-meta", children: [
        "UTF-8 length: ",
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: hex.byteLength }),
        " bytes"
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "cod-pre", children: hex.dump })
    ] }),
    tab === "html" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 3, value: input, onChange: (e) => setInput(e.target.value), spellCheck: false }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "cod-meta", children: "Escaped:" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "cod-pre", children: escapeHtmlEntities(input) }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "cod-meta", children: "Unescaped:" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "cod-pre", children: unescapeHtmlEntities(input) })
    ] }),
    tab === "datauri" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "cod-row", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "text", value: mime, onChange: (e) => setMime(e.target.value), placeholder: "MIME type" }) }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 2, value: input, onChange: (e) => setInput(e.target.value), spellCheck: false }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "cod-pre", children: encodedUri }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "cod-meta", children: "Inspect Data URI:" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 2, value: dataUriInput, onChange: (e) => setDataUriInput(e.target.value), spellCheck: false }),
      parsedUri.ok ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "cod-pre", children: `MIME: ${parsedUri.data.mime}
Bytes: ${parsedUri.data.byteLength} (base64=${parsedUri.data.isBase64})
${parsedUri.data.decodedText ?? "[binary payload]"}` }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "cod-err", children: parsedUri.error })
    ] })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "cod-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "cod-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CodecLabPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "cod-tbtn", title: "UTF-8 Hex Dump, HTML Entities & Data-URI Codec", "aria-label": "Hex DataURI", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(BinaryIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".cod-tbtn {\n  display: inline-flex; align-items: center; justify-content: center;\n  width: 28px; height: 28px; border: 0; border-radius: 6px;\n  background: transparent; color: inherit; cursor: pointer;\n}\n.cod-tbtn:hover { background: rgba(128,128,128,.16); }\n.cod-mask {\n  position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;\n  background: rgba(10,12,18,.56); backdrop-filter: blur(2px);\n}\n.cod-modal {\n  width: min(740px, 94vw); max-height: 86vh; overflow: auto; border-radius: 12px;\n  background: var(--bg-primary, #14171f); color: var(--text-primary, #e7eaf0);\n  border: 1px solid rgba(148,163,184,.25); padding: 14px;\n}\n.cod-panel { display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; }\n.cod-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }\n.cod-row { display: flex; align-items: center; gap: 6px; }\n.cod-panel input, .cod-panel textarea {\n  width: 100%; box-sizing: border-box; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n  font-size: 12px; padding: 7px 8px; border-radius: 6px; border: 1px solid rgba(148,163,184,.28);\n  background: rgba(15,23,42,.38); color: inherit;\n}\n.cod-panel button {\n  border: 1px solid rgba(148,163,184,.3); border-radius: 6px; padding: 3px 9px;\n  background: rgba(148,163,184,.12); color: inherit; cursor: pointer; font-size: 12px;\n}\n.cod-panel button.cod-primary { background: #2563eb; border-color: #2563eb; color: #fff; }\n.cod-meta { font-size: 12px; opacity: .82; }\n.cod-err { color: #f87171; padding: 6px 8px; border-radius: 6px; background: rgba(239,68,68,.14); }\n.cod-pre {\n  margin: 0; padding: 9px; border-radius: 8px; max-height: 220px; overflow: auto;\n  background: rgba(15,23,42,.5); border: 1px solid rgba(148,163,184,.2);\n  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.5px;\n  white-space: pre-wrap; word-break: break-all;\n}\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "base-datauri-codec: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "Hex & DataURI",
      guide: [{ id: "base-datauri-codec", order: 65, title: () => "Hex, Entity & Data-URI", description: () => "xxd-style UTF-8 hex dump, HTML entity & Data-URI encoder/decoder", icon: BinaryIcon }]
    });
  }, "base-datauri-codec: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CodecLabPanel, {})
  )), "base-datauri-codec: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "base-datauri-codec-modal", order: 87, inject: () => ({ store }) },
    ModalHost
  )), "base-datauri-codec: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "base-datauri-codec-trigger", order: 36, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "base-datauri-codec: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

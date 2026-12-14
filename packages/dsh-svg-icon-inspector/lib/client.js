window.__ModuleLoader__.load({id:"dsh-svg-icon-inspector",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/svg-core.mjs
var JSX_ATTR_MAP = Object.freeze({
  class: "className",
  "stroke-width": "strokeWidth",
  "stroke-linecap": "strokeLinecap",
  "stroke-linejoin": "strokeLinejoin",
  "stroke-dasharray": "strokeDasharray",
  "stroke-dashoffset": "strokeDashoffset",
  "stroke-miterlimit": "strokeMiterlimit",
  "stroke-opacity": "strokeOpacity",
  "fill-rule": "fillRule",
  "clip-rule": "clipRule",
  "fill-opacity": "fillOpacity",
  "stop-color": "stopColor",
  "stop-opacity": "stopOpacity",
  "xmlns:xlink": "xmlnsXlink",
  "xlink:href": "xlinkHref"
});
function sanitizeAndOptimizeSvg(rawSvg) {
  const src = String(rawSvg || "");
  const warnings = [];
  let out = src;
  if (/<script\b/i.test(out)) warnings.push("Stripped <script> tag");
  if (/<foreignObject\b/i.test(out)) warnings.push("Stripped <foreignObject> tag");
  if (/\son[a-z]+\s*=/i.test(out)) warnings.push("Stripped inline event handler attribute(s)");
  if (/javascript:/i.test(out)) warnings.push("Neutralized javascript: URI");
  out = out.replace(/<\?xml[\s\S]*?\?>/gi, "").replace(/<!DOCTYPE[\s\S]*?>/gi, "").replace(/<!--[\s\S]*?-->/g, "").replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "").replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject>/gi, "").replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "").replace(/(href|xlink:href)\s*=\s*(['"])\s*javascript:[^'"]*\2/gi, "").replace(/>\s+</g, "><").replace(/\s{2,}/g, " ").trim();
  const origBytes = src.length;
  const cleanBytes = out.length;
  const savedPct = origBytes > 0 ? Number(((origBytes - cleanBytes) / origBytes * 100).toFixed(1)) : 0;
  const viewBox = /viewBox=["']([^"']+)["']/i.exec(out)?.[1] || "";
  return {
    ok: out.startsWith("<svg"),
    svg: out,
    viewBox,
    origBytes,
    cleanBytes,
    savedPct,
    warnings
  };
}
function svgToReactJsx(rawSvg, componentName = "CustomIcon") {
  const { svg } = sanitizeAndOptimizeSvg(rawSvg);
  const safeName = String(componentName || "CustomIcon").replace(/[^A-Za-z0-9_]/g, "") || "CustomIcon";
  let jsx2 = svg;
  for (const [k, v] of Object.entries(JSX_ATTR_MAP)) {
    const re = new RegExp(`\\b${k.replace(":", "\\:")}=`, "g");
    jsx2 = jsx2.replace(re, `${v}=`);
  }
  jsx2 = jsx2.replace(/^<svg\b/, "<svg {...props}");
  return `export function ${safeName}(props) {
  return (
    ${jsx2}
  );
}
`;
}
function svgToDataUri(rawSvg) {
  const { svg } = sanitizeAndOptimizeSvg(rawSvg);
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-svg-icon-inspector";
var TAB_KIND = "svg-icon-inspector";
var inject = ["slots"];
var SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <!-- demo icon -->
  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
</svg>`;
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
function VectorIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polygon", { points: "12 2 2 7 12 12 22 7 12 2" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polyline", { points: "2 17 12 22 22 17" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polyline", { points: "2 12 12 17 22 12" })
  ] });
}
function SvgPanel({ onClose }) {
  const [raw, setRaw] = (0, import_react.useState)(SAMPLE_SVG);
  const [compName, setCompName] = (0, import_react.useState)("StarIcon");
  const [outMode, setOutMode] = (0, import_react.useState)("jsx");
  const [notice, setNotice] = (0, import_react.useState)("");
  const cleaned = (0, import_react.useMemo)(() => sanitizeAndOptimizeSvg(raw), [raw]);
  const jsx2 = (0, import_react.useMemo)(() => svgToReactJsx(raw, compName), [raw, compName]);
  const dataUri = (0, import_react.useMemo)(() => svgToDataUri(raw), [raw]);
  const activeOutput = outMode === "jsx" ? jsx2 : outMode === "uri" ? dataUri : cleaned.svg;
  const copyOut = async () => {
    try {
      await navigator.clipboard.writeText(activeOutput);
      setNotice(`Copied ${outMode.toUpperCase()} output.`);
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "svi-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "svi-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "SVG Icon Inspector" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "svi-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "svi-primary", onClick: copyOut, children: "Copy" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "svi-preview-box", children: [
      cleaned.ok ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", { alt: "Sanitized SVG preview", src: dataUri, width: 48, height: 48 }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", { children: "Invalid <svg> markup" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "svi-meta", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
          "viewBox: ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: cleaned.viewBox || "none" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
          "Size: ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("b", { children: [
            cleaned.origBytes,
            "B \u2192 ",
            cleaned.cleanBytes,
            "B"
          ] }),
          " (",
          cleaned.savedPct,
          "% saved)"
        ] }),
        cleaned.warnings.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "svi-warn", children: [
          "\u26A0 ",
          cleaned.warnings.join("; ")
        ] })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 5, value: raw, onChange: (e) => setRaw(e.target.value), placeholder: "Paste raw <svg>...</svg> markup..." }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "svi-row", style: { marginBottom: 6 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", "aria-pressed": outMode === "jsx", onClick: () => setOutMode("jsx"), children: "React JSX" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", "aria-pressed": outMode === "svg", onClick: () => setOutMode("svg"), children: "Minified SVG" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", "aria-pressed": outMode === "uri", onClick: () => setOutMode("uri"), children: "Data URI" }),
      outMode === "jsx" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "svi-input", value: compName, onChange: (e) => setCompName(e.target.value), placeholder: "IconName" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "svi-out", children: activeOutput }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "svi-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "svi-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "svi-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SvgPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "svi-tbtn", title: "SVG Icon Inspector & JSX Converter", "aria-label": "SVG Inspector", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(VectorIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = '.svi-panel { padding:12px; color:#e6edf8; font:12px/1.5 system-ui,-apple-system,sans-serif; }\n.svi-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }\n.svi-row { display:flex; align-items:center; gap:6px; flex-wrap:wrap; }\n.svi-panel button { padding:4px 8px; border-radius:6px; border:1px solid #ffffff24; background:#192338; color:#e6edf8; cursor:pointer; font-size:11px; }\n.svi-panel button[aria-pressed="true"], .svi-primary { background:#2563eb33!important; border-color:#60a5fa88!important; color:#bfdbfe!important; }\n.svi-preview-box { display:flex; align-items:center; gap:12px; padding:10px; border-radius:8px; border:1px solid #ffffff1c; background:#0d1526; margin-bottom:8px; }\n.svi-meta { font-size:11px; color:#9eb0cf; }\n.svi-warn { color:#fde68a; margin-top:2px; }\n.svi-input, .svi-panel textarea { background:#0e1524; color:#e6edf8; border:1px solid #ffffff28; border-radius:6px; padding:5px 8px; font:11px/1.45 ui-monospace,Consolas,monospace; box-sizing:border-box; }\n.svi-input { flex:1; min-width:80px; }\n.svi-panel textarea { width:100%; margin-bottom:8px; resize:vertical; }\n.svi-out { background:#0a0f1a; border:1px solid #ffffff1c; border-radius:8px; padding:9px; margin:0; max-height:220px; overflow:auto; white-space:pre-wrap; word-break:break-all; font:11px/1.45 ui-monospace,Consolas,monospace; }\n.svi-notice { margin-top:8px; padding:6px 8px; border-radius:6px; background:#1c2940; color:#93c5fd; font-size:11px; }\n.svi-mask { position:fixed; inset:0; z-index:9998; background:#00000070; display:grid; place-items:center; padding:16px; }\n.svi-modal { width:min(640px,100%); background:#0f1624; border:1px solid #2b3a59; border-radius:12px; box-shadow:0 16px 48px #000a; }\n.svi-tbtn { width:28px; height:28px; display:inline-grid; place-items:center; border:0; border-radius:6px; background:transparent; color:inherit; cursor:pointer; }\n.svi-tbtn:hover { background:#ffffff14; }\n';
    document.head.appendChild(style);
    return () => style.remove();
  }, "svg-icon-inspector: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "SVG Lab",
      guide: [{ id: "svg-icon-inspector", order: 37, title: () => "SVG Icon Inspector", description: () => "Offline SVG XSS sanitizer, minifier, Data-URI & React JSX converter", icon: VectorIcon }]
    });
  }, "svg-icon-inspector: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SvgPanel, {})
  )), "svg-icon-inspector: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "svg-icon-inspector-modal", order: 59, inject: () => ({ store }) },
    ModalHost
  )), "svg-icon-inspector: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "svg-icon-inspector-trigger", order: 64, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "svg-icon-inspector: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

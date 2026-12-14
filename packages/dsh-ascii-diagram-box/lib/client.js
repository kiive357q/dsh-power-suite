window.__ModuleLoader__.load({id:"dsh-ascii-diagram-box",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/ascii-core.mjs
var BOX_STYLES = {
  rounded: { tl: "\u256D", tr: "\u256E", bl: "\u2570", br: "\u256F", h: "\u2500", v: "\u2502", ml: "\u251C", mr: "\u2524", tm: "\u252C", bm: "\u2534", x: "\u253C" },
  single: { tl: "\u250C", tr: "\u2510", bl: "\u2514", br: "\u2518", h: "\u2500", v: "\u2502", ml: "\u251C", mr: "\u2524", tm: "\u252C", bm: "\u2534", x: "\u253C" },
  double: { tl: "\u2554", tr: "\u2557", bl: "\u255A", br: "\u255D", h: "\u2550", v: "\u2551", ml: "\u2560", mr: "\u2563", tm: "\u2566", bm: "\u2569", x: "\u256C" },
  heavy: { tl: "\u250F", tr: "\u2513", bl: "\u2517", br: "\u251B", h: "\u2501", v: "\u2503", ml: "\u2523", mr: "\u252B", tm: "\u2533", bm: "\u253B", x: "\u254B" },
  ascii: { tl: "+", tr: "+", bl: "+", br: "+", h: "-", v: "|", ml: "+", mr: "+", tm: "+", bm: "+", x: "+" }
};
function displayWidth(str) {
  let w = 0;
  for (const ch of String(str ?? "")) {
    const cp = ch.codePointAt(0);
    const wide = cp >= 4352 && cp <= 4447 || cp >= 11904 && cp <= 42191 || cp >= 44032 && cp <= 55203 || cp >= 63744 && cp <= 64255 || cp >= 65040 && cp <= 65135 || cp >= 65280 && cp <= 65376 || cp >= 127744 && cp <= 129791;
    w += wide ? 2 : 1;
  }
  return w;
}
function padRight(str, width) {
  const diff = Math.max(0, width - displayWidth(str));
  return str + " ".repeat(diff);
}
function renderBox(text, { style = "rounded", title = "", padding = 1 } = {}) {
  const s = BOX_STYLES[style] || BOX_STYLES.rounded;
  const lines = String(text ?? "").split(/\r?\n/);
  const titleStr = title ? ` ${title} ` : "";
  const contentW = Math.max(displayWidth(titleStr), ...lines.map(displayWidth), 4);
  const innerW = contentW + padding * 2;
  const padStr = " ".repeat(padding);
  let top;
  if (titleStr) {
    const rem = Math.max(0, innerW - displayWidth(titleStr) - 1);
    top = `${s.tl}${s.h}${titleStr}${s.h.repeat(rem)}${s.tr}`;
  } else {
    top = `${s.tl}${s.h.repeat(innerW)}${s.tr}`;
  }
  const body = lines.map((ln) => `${s.v}${padStr}${padRight(ln, contentW)}${padStr}${s.v}`);
  const bottom = `${s.bl}${s.h.repeat(innerW)}${s.br}`;
  return [top, ...body, bottom].join("\n");
}
function renderFlow(steps, { style = "rounded", direction = "horizontal" } = {}) {
  const list = (Array.isArray(steps) ? steps : String(steps ?? "").split(/->|=>|→|,|\r?\n/)).map((x) => x.trim()).filter(Boolean);
  if (!list.length) return "";
  const s = BOX_STYLES[style] || BOX_STYLES.rounded;
  if (direction === "vertical") {
    const maxW = Math.max(...list.map(displayWidth), 4);
    const out = [];
    for (let i = 0; i < list.length; i++) {
      const box = renderBox(padRight(list[i], maxW), { style, padding: 1 });
      out.push(box);
      if (i < list.length - 1) {
        const mid2 = Math.floor((maxW + 4) / 2);
        out.push(`${" ".repeat(mid2)}\u2502`);
        out.push(`${" ".repeat(mid2)}\u25BC`);
      }
    }
    return out.join("\n");
  }
  const arrow = style === "ascii" ? " --> " : " \u2500\u2500\u25B6 ";
  const gap = " ".repeat(displayWidth(arrow));
  const top = [];
  const mid = [];
  const bot = [];
  for (let i = 0; i < list.length; i++) {
    const label = list[i];
    const w = displayWidth(label) + 2;
    top.push(`${s.tl}${s.h.repeat(w)}${s.tr}`);
    mid.push(`${s.v} ${label} ${s.v}`);
    bot.push(`${s.bl}${s.h.repeat(w)}${s.br}`);
    if (i < list.length - 1) {
      top.push(gap);
      mid.push(arrow);
      bot.push(gap);
    }
  }
  return [top.join(""), mid.join(""), bot.join("")].join("\n");
}
function renderPathTree(rawText) {
  const lines = String(rawText ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return "";
  const root = /* @__PURE__ */ new Map();
  for (const ln of lines) {
    const parts = ln.replace(/\\/g, "/").split("/").filter(Boolean);
    let cur = root;
    for (const seg of parts) {
      if (!cur.has(seg)) cur.set(seg, /* @__PURE__ */ new Map());
      cur = cur.get(seg);
    }
  }
  const out = [];
  function walk(map, prefix) {
    const entries = [...map.entries()];
    entries.forEach(([key, child], idx) => {
      const last = idx === entries.length - 1;
      out.push(`${prefix}${last ? "\u2514\u2500\u2500 " : "\u251C\u2500\u2500 "}${key}${child.size ? "/" : ""}`);
      if (child.size) walk(child, prefix + (last ? "    " : "\u2502   "));
    });
  }
  walk(root, "");
  return out.join("\n");
}
function renderBoxTable(rawText, { style = "single" } = {}) {
  const s = BOX_STYLES[style] || BOX_STYLES.single;
  const rows = String(rawText ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => l.split("|").map((c) => c.trim()));
  if (!rows.length) return "";
  const colCount = Math.max(...rows.map((r) => r.length));
  const widths = Array.from({ length: colCount }, () => 1);
  for (const r of rows) {
    for (let c = 0; c < colCount; c++) {
      widths[c] = Math.max(widths[c], displayWidth(r[c] ?? ""));
    }
  }
  const line = (l, m, r) => l + widths.map((w) => s.h.repeat(w + 2)).join(m) + r;
  const formatRow = (r) => s.v + widths.map((w, i) => ` ${padRight(r[i] ?? "", w)} `).join(s.v) + s.v;
  const out = [line(s.tl, s.tm, s.tr), formatRow(rows[0])];
  if (rows.length > 1) {
    out.push(line(s.ml, s.x, s.mr));
    for (let i = 1; i < rows.length; i++) out.push(formatRow(rows[i]));
  }
  out.push(line(s.bl, s.bm, s.br));
  return out.join("\n");
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-ascii-diagram-box";
var TAB_KIND = "ascii-diagram-box";
var inject = ["slots"];
var DEFAULTS = {
  box: "DeepSeek Harness Offline Suite\nZero-CDN \xB7 Pure Local Execution",
  flow: "Client -> Router -> Sandbox -> Response",
  tree: "src/index.mjs\nsrc/ui/panel.jsx\nsrc/ui/theme.css\ntests/core.test.mjs",
  table: "Plugin | Slash Cmd | Deps\ndsh-ascii-diagram-box | /ascii-box | 0\ndsh-semver-range-lab | /semver-check | 0"
};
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
function BoxIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "3", y: "4", width: "18", height: "16", rx: "2" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "3", y1: "10", x2: "21", y2: "10" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "9", y1: "10", x2: "9", y2: "20" })
  ] });
}
function AsciiDiagramPanel({ onClose }) {
  const [mode, setMode] = (0, import_react.useState)("flow");
  const [style, setStyle] = (0, import_react.useState)("rounded");
  const [direction, setDirection] = (0, import_react.useState)("horizontal");
  const [title, setTitle] = (0, import_react.useState)("Architecture");
  const [input, setInput] = (0, import_react.useState)(DEFAULTS.flow);
  const [notice, setNotice] = (0, import_react.useState)("");
  const switchMode = (next) => {
    setMode(next);
    setInput(DEFAULTS[next]);
  };
  const diagram = (0, import_react.useMemo)(() => {
    if (mode === "flow") return renderFlow(input, { style, direction });
    if (mode === "tree") return renderPathTree(input);
    if (mode === "table") return renderBoxTable(input, { style });
    return renderBox(input, { style, title });
  }, [mode, style, direction, title, input]);
  const copyOut = async () => {
    try {
      await navigator.clipboard.writeText(diagram);
      setNotice(`Copied ${mode} ASCII diagram.`);
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "asc-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "asc-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "ASCII Diagram Box" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "asc-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "asc-primary", onClick: copyOut, children: "Copy Diagram" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "asc-row", children: [
      ["box", "flow", "tree", "table"].map((m) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: mode === m ? "asc-primary" : "", onClick: () => switchMode(m), children: m.toUpperCase() }, m)),
      mode !== "tree" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", { value: style, onChange: (e) => setStyle(e.target.value), children: Object.keys(BOX_STYLES).map((k) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: k, children: k }, k)) }),
      mode === "flow" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", { value: direction, onChange: (e) => setDirection(e.target.value), children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "horizontal", children: "horizontal" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "vertical", children: "vertical" })
      ] }),
      mode === "box" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "text", value: title, onChange: (e) => setTitle(e.target.value), placeholder: "Optional title" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 4, value: input, onChange: (e) => setInput(e.target.value), spellCheck: false }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "asc-pre", children: diagram }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "asc-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "asc-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "asc-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AsciiDiagramPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "asc-tbtn", title: "ASCII / Unicode Box, Flow, Tree & Table Renderer", "aria-label": "ASCII Box", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(BoxIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".asc-tbtn {\n  display: inline-flex; align-items: center; justify-content: center;\n  width: 28px; height: 28px; border: 0; border-radius: 6px;\n  background: transparent; color: inherit; cursor: pointer;\n}\n.asc-tbtn:hover { background: rgba(128,128,128,.16); }\n.asc-mask {\n  position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;\n  background: rgba(10,12,18,.56); backdrop-filter: blur(2px);\n}\n.asc-modal {\n  width: min(740px, 94vw); max-height: 86vh; overflow: auto; border-radius: 12px;\n  background: var(--bg-primary, #14171f); color: var(--text-primary, #e7eaf0);\n  border: 1px solid rgba(148,163,184,.25); padding: 14px;\n}\n.asc-panel { display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; }\n.asc-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }\n.asc-row { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }\n.asc-panel select, .asc-panel input {\n  padding: 3px 7px; border-radius: 6px; border: 1px solid rgba(148,163,184,.3);\n  background: rgba(15,23,42,.45); color: inherit; font-size: 12px;\n}\n.asc-panel textarea {\n  width: 100%; box-sizing: border-box; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n  font-size: 12px; padding: 8px; border-radius: 6px; border: 1px solid rgba(148,163,184,.28);\n  background: rgba(15,23,42,.38); color: inherit; resize: vertical;\n}\n.asc-panel button {\n  border: 1px solid rgba(148,163,184,.3); border-radius: 6px; padding: 3px 9px;\n  background: rgba(148,163,184,.12); color: inherit; cursor: pointer; font-size: 12px;\n}\n.asc-panel button.asc-primary { background: #2563eb; border-color: #2563eb; color: #fff; }\n.asc-pre {\n  margin: 0; padding: 10px; border-radius: 8px; overflow: auto; max-height: 300px;\n  background: rgba(15,23,42,.55); border: 1px solid rgba(148,163,184,.2);\n  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; line-height: 1.35;\n}\n.asc-notice { font-size: 11.5px; color: #38bdf8; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "ascii-diagram-box: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "ASCII Box",
      guide: [{ id: "ascii-diagram-box", order: 54, title: () => "ASCII Diagram Box", description: () => "CJK-aware Unicode/ASCII banners, flow pipelines, trees & tables", icon: BoxIcon }]
    });
  }, "ascii-diagram-box: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AsciiDiagramPanel, {})
  )), "ascii-diagram-box: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "ascii-diagram-box-modal", order: 76, inject: () => ({ store }) },
    ModalHost
  )), "ascii-diagram-box: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "ascii-diagram-box-trigger", order: 47, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "ascii-diagram-box: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

window.__ModuleLoader__.load({id:"dsh-xml-html-tree",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/xml-core.mjs
var HTML_VOID_TAGS = /* @__PURE__ */ new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr"
]);
function parseAttributes(attrText) {
  const attrs = {};
  const re = /([A-Za-z_:@][A-Za-z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(attrText)) !== null) {
    attrs[m[1]] = m[2] ?? m[3] ?? m[4] ?? true;
  }
  return attrs;
}
function parseXmlTree(rawSource, { htmlMode = false } = {}) {
  const src = String(rawSource ?? "");
  const tokenRe = /(<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<![A-Za-z][^>]*>|<\/?[A-Za-z_][A-Za-z0-9_.:-]*(?:\s+[^<>]*?)?\/?>|[^<]+)/g;
  const errors = [];
  const stack = [];
  const roots = [];
  const tagCounts = {};
  let nodeCount = 0;
  let maxDepth = 0;
  let m;
  while ((m = tokenRe.exec(src)) !== null) {
    const tok = m[0];
    if (tok.startsWith("<!--") || tok.startsWith("<?") || tok.startsWith("<!DOCTYPE") || tok.startsWith("<!doctype")) {
      continue;
    }
    if (tok.startsWith("<![CDATA[")) {
      const text = tok.slice(9, -3);
      if (stack.length && text) {
        const cur = stack[stack.length - 1];
        cur.text = cur.text ? `${cur.text}${text}` : text;
      }
      continue;
    }
    if (tok.startsWith("</")) {
      const closeName = tok.slice(2, -1).trim();
      if (!stack.length) {
        errors.push(`Unexpected closing tag </${closeName}> with empty stack`);
        continue;
      }
      const top = stack[stack.length - 1];
      const matches = htmlMode ? top.tag.toLowerCase() === closeName.toLowerCase() : top.tag === closeName;
      if (!matches) {
        errors.push(`Mismatched closing tag </${closeName}> (expected </${top.tag}>)`);
        const idx = stack.map((n) => htmlMode ? n.tag.toLowerCase() : n.tag).lastIndexOf(htmlMode ? closeName.toLowerCase() : closeName);
        if (idx >= 0) stack.splice(idx);
      } else {
        stack.pop();
      }
      continue;
    }
    if (tok.startsWith("<")) {
      const selfClosing = tok.endsWith("/>");
      const inner = tok.slice(1, selfClosing ? -2 : -1).trim();
      const sp = inner.search(/\s/);
      const tag = sp === -1 ? inner : inner.slice(0, sp);
      const attrPart = sp === -1 ? "" : inner.slice(sp + 1);
      const attrs = parseAttributes(attrPart);
      const node = { tag, attrs, text: "", children: [] };
      nodeCount++;
      tagCounts[tag] = (tagCounts[tag] ?? 0) + 1;
      if (stack.length) {
        stack[stack.length - 1].children.push(node);
      } else {
        roots.push(node);
      }
      const isVoid = htmlMode && HTML_VOID_TAGS.has(tag.toLowerCase());
      if (!selfClosing && !isVoid) {
        stack.push(node);
        if (stack.length > maxDepth) maxDepth = stack.length;
      } else {
        const d = stack.length + 1;
        if (d > maxDepth) maxDepth = d;
      }
      continue;
    }
    const trimmed = tok.trim();
    if (trimmed && stack.length) {
      const cur = stack[stack.length - 1];
      cur.text = cur.text ? `${cur.text} ${trimmed}` : trimmed;
    }
  }
  for (let i = stack.length - 1; i >= 0; i--) {
    errors.push(`Unclosed tag <${stack[i].tag}>`);
  }
  if (!htmlMode && roots.length > 1) {
    errors.push(`XML requires a single root element (found ${roots.length})`);
  }
  return {
    valid: errors.length === 0 && nodeCount > 0,
    errors,
    nodeCount,
    maxDepth,
    tagCounts,
    roots
  };
}
function serializeNode(node, depth, step) {
  const pad = step > 0 ? " ".repeat(depth * step) : "";
  const nl = step > 0 ? "\n" : "";
  const attrStr = Object.entries(node.attrs).map(([k, v]) => v === true ? ` ${k}` : ` ${k}="${String(v).replace(/"/g, "&quot;")}"`).join("");
  if (!node.children.length && !node.text) {
    return `${pad}<${node.tag}${attrStr} />`;
  }
  if (!node.children.length) {
    return `${pad}<${node.tag}${attrStr}>${node.text}</${node.tag}>`;
  }
  const inner = [];
  if (node.text) inner.push(`${step > 0 ? " ".repeat((depth + 1) * step) : ""}${node.text}`);
  for (const ch of node.children) inner.push(serializeNode(ch, depth + 1, step));
  return `${pad}<${node.tag}${attrStr}>${nl}${inner.join(nl)}${nl}${pad}</${node.tag}>`;
}
function formatXml(rawSource, { indent = 2, htmlMode = false } = {}) {
  const parsed = parseXmlTree(rawSource, { htmlMode });
  const nl = indent > 0 ? "\n" : "";
  const formatted = parsed.roots.map((r) => serializeNode(r, 0, indent)).join(nl);
  return { ...parsed, formatted };
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-xml-html-tree";
var TAB_KIND = "xml-html-tree";
var inject = ["slots"];
var SAMPLE_XML = `<service name="gateway" version="2.0"><endpoint path="/health" method="GET"/><routes><route id="r1">chat</route><route id="r2">embed</route></routes></service>`;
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
function CodeTagsIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polyline", { points: "8 6 2 12 8 18" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polyline", { points: "16 6 22 12 16 18" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "14", y1: "4", x2: "10", y2: "20" })
  ] });
}
function XmlTreePanel({ onClose }) {
  const [src, setSrc] = (0, import_react.useState)(SAMPLE_XML);
  const [htmlMode, setHtmlMode] = (0, import_react.useState)(false);
  const [view, setView] = (0, import_react.useState)("formatted");
  const [notice, setNotice] = (0, import_react.useState)("");
  const parsed = (0, import_react.useMemo)(() => formatXml(src, { indent: view === "minified" ? 0 : 2, htmlMode }), [src, htmlMode, view]);
  const output = view === "json" ? JSON.stringify(parsed.roots, null, 2) : parsed.formatted;
  const copyOut = async () => {
    try {
      await navigator.clipboard.writeText(output);
      setNotice(`Copied ${view.toUpperCase()} output.`);
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "xml-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "xml-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "XML / HTML Tree Lab" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "xml-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { className: "xml-chk", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked: htmlMode, onChange: (e) => setHtmlMode(e.target.checked) }),
          "HTML void tags"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "xml-primary", onClick: copyOut, children: "Copy" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 5, value: src, onChange: (e) => setSrc(e.target.value), spellCheck: false }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "xml-stats", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: parsed.valid ? "xml-ok" : "xml-err", children: parsed.valid ? "Well-Formed" : `${parsed.errors.length} Error(s)` }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
        "Nodes: ",
        parsed.nodeCount
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
        "Max Depth: ",
        parsed.maxDepth
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "xml-row", children: ["formatted", "minified", "json"].map((m) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: view === m ? "xml-primary" : "", onClick: () => setView(m), children: m.toUpperCase() }, m)) })
    ] }),
    parsed.errors.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "xml-errbox", children: parsed.errors.join(" \xB7 ") }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "xml-pre", children: output }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "xml-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "xml-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "xml-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(XmlTreePanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "xml-tbtn", title: "XML / HTML Tree Linter, Formatter & JSON Converter", "aria-label": "XML Tree", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CodeTagsIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".xml-tbtn {\n  display: inline-flex; align-items: center; justify-content: center;\n  width: 28px; height: 28px; border: 0; border-radius: 6px;\n  background: transparent; color: inherit; cursor: pointer;\n}\n.xml-tbtn:hover { background: rgba(128,128,128,.16); }\n.xml-mask {\n  position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;\n  background: rgba(10,12,18,.56); backdrop-filter: blur(2px);\n}\n.xml-modal {\n  width: min(760px, 94vw); max-height: 86vh; overflow: auto; border-radius: 12px;\n  background: var(--bg-primary, #14171f); color: var(--text-primary, #e7eaf0);\n  border: 1px solid rgba(148,163,184,.25); padding: 14px;\n}\n.xml-panel { display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; }\n.xml-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }\n.xml-row { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }\n.xml-chk { display: inline-flex; align-items: center; gap: 4px; font-size: 11.5px; opacity: .88; }\n.xml-panel textarea {\n  width: 100%; box-sizing: border-box; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n  font-size: 12px; padding: 8px; border-radius: 6px; border: 1px solid rgba(148,163,184,.28);\n  background: rgba(15,23,42,.38); color: inherit; resize: vertical;\n}\n.xml-panel button {\n  border: 1px solid rgba(148,163,184,.3); border-radius: 6px; padding: 3px 9px;\n  background: rgba(148,163,184,.12); color: inherit; cursor: pointer; font-size: 12px;\n}\n.xml-panel button.xml-primary { background: #2563eb; border-color: #2563eb; color: #fff; }\n.xml-stats { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; font-size: 12px; }\n.xml-ok { color: #22c55e; font-weight: 600; }\n.xml-err { color: #f87171; font-weight: 600; }\n.xml-errbox { padding: 6px 8px; border-radius: 6px; background: rgba(239,68,68,.14); color: #fca5a5; font-size: 11.5px; }\n.xml-pre {\n  margin: 0; padding: 10px; border-radius: 8px; max-height: 300px; overflow: auto;\n  background: rgba(15,23,42,.5); border: 1px solid rgba(148,163,184,.2);\n  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.5px;\n}\n.xml-notice { font-size: 11.5px; color: #38bdf8; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "xml-html-tree: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "XML / HTML",
      guide: [{ id: "xml-html-tree", order: 50, title: () => "XML / HTML Tree Lab", description: () => "Well-formedness linter, pretty-printer, minifier & XML-to-JSON tree", icon: CodeTagsIcon }]
    });
  }, "xml-html-tree: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(XmlTreePanel, {})
  )), "xml-html-tree: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "xml-html-tree-modal", order: 72, inject: () => ({ store }) },
    ModalHost
  )), "xml-html-tree: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "xml-html-tree-trigger", order: 51, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "xml-html-tree: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

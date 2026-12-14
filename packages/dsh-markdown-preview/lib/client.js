window.__ModuleLoader__.load({id:"dsh-markdown-preview",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/md-core.mjs
function escapeHtml(str) {
  return String(str ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}
function slugifyHeading(text) {
  return String(text || "").toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, "").trim().replace(/\s+/g, "-").slice(0, 64) || "section";
}
function renderInline(raw) {
  let s = escapeHtml(raw);
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (_m, inner) => {
    const idx = codes.push(`<code>${inner}</code>`) - 1;
    return `\0CODE${idx}\0`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  s = s.replace(/~~([^~]+)~~/g, "<del>$1</del>");
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  s = s.replace(/\x00CODE(\d+)\x00/g, (_m, i) => codes[Number(i)]);
  return s;
}
function extractToc(markdown) {
  const headings = [];
  let inFence = false;
  for (const line of String(markdown || "").split(/\r?\n/)) {
    if (/^```/.test(line.trim())) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = /^(#{1,6})\s+(.+?)\s*#*$/.exec(line);
    if (m) {
      headings.push({
        level: m[1].length,
        text: m[2].trim(),
        slug: slugifyHeading(m[2])
      });
    }
  }
  return headings;
}
function computeDocStats(markdown) {
  const text = String(markdown || "");
  const cjk = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  const words = (text.replace(/[\u4e00-\u9fff]/g, " ").match(/[A-Za-z0-9_'-]+/g) || []).length;
  const totalUnits = cjk + words;
  const readingMinutes = Math.max(1, Math.ceil(totalUnits / 240));
  const lines = text ? text.split(/\r?\n/).length : 0;
  const headings = extractToc(text).length;
  return { chars: text.length, lines, words, cjk, headings, readingMinutes };
}
function renderMarkdownHtml(markdown) {
  const lines = String(markdown || "").split(/\r?\n/);
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const fence = /^```([A-Za-z0-9_+-]*)/.exec(line.trim());
    if (fence) {
      const lang = escapeHtml(fence[1] || "");
      const buf = [];
      i += 1;
      while (i < lines.length && !/^```/.test(lines[i].trim())) {
        buf.push(escapeHtml(lines[i]));
        i += 1;
      }
      i += 1;
      out.push(`<pre><code class="lang-${lang}">${buf.join("\n")}</code></pre>`);
      continue;
    }
    const hm = /^(#{1,6})\s+(.+?)\s*#*$/.exec(line);
    if (hm) {
      const lv = hm[1].length;
      const slug = slugifyHeading(hm[2]);
      out.push(`<h${lv} id="${escapeHtml(slug)}">${renderInline(hm[2])}</h${lv}>`);
      i += 1;
      continue;
    }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line.trim())) {
      out.push("<hr />");
      i += 1;
      continue;
    }
    if (line.startsWith(">")) {
      const q = [];
      while (i < lines.length && lines[i].startsWith(">")) {
        q.push(renderInline(lines[i].replace(/^>\s?/, "")));
        i += 1;
      }
      out.push(`<blockquote>${q.join("<br />")}</blockquote>`);
      continue;
    }
    if (/^\s*[-*+]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(`<li>${renderInline(lines[i].replace(/^\s*[-*+]\s+/, ""))}</li>`);
        i += 1;
      }
      out.push(`<ul>${items.join("")}</ul>`);
      continue;
    }
    if (line.includes("|") && i + 1 < lines.length && /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])) {
      const splitRow = (r) => r.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      const headers = splitRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) {
        rows.push(splitRow(lines[i]));
        i += 1;
      }
      out.push(
        `<table><thead><tr>${headers.map((h) => `<th>${renderInline(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${renderInline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`
      );
      continue;
    }
    if (!line.trim()) {
      i += 1;
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|```|>|\s*[-*+]\s)/.test(lines[i])) {
      para.push(renderInline(lines[i]));
      i += 1;
    }
    out.push(`<p>${para.join(" ")}</p>`);
  }
  return out.join("\n");
}
function buildStandaloneHtml(markdown, { title = "Markdown Document", theme = "dark" } = {}) {
  const body = renderMarkdownHtml(markdown);
  const bg = theme === "light" ? "#ffffff" : "#0b101b";
  const fg = theme === "light" ? "#1e293b" : "#e6edf8";
  const codeBg = theme === "light" ? "#f1f5f9" : "#131d31";
  return `<!doctype html><html><head><meta charset="utf-8"/><title>${escapeHtml(title)}</title><style>body{max-width:820px;margin:32px auto;padding:0 20px;font:15px/1.65 system-ui,sans-serif;background:${bg};color:${fg};}pre{background:${codeBg};padding:12px;border-radius:8px;overflow:auto;}code{background:${codeBg};padding:2px 5px;border-radius:4px;}table{border-collapse:collapse;width:100%;}th,td{border:1px solid #64748b55;padding:6px 10px;text-align:left;}blockquote{border-left:3px solid #60a5fa;margin:8px 0;padding-left:12px;opacity:.85;}</style></head><body>${body}</body></html>`;
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-markdown-preview";
var TAB_KIND = "markdown-preview";
var inject = ["slots"];
var SAMPLE_MD = `# Architecture Summary

Fast **offline** previewer with zero CDN calls.

| Component | Runtime | Status |
| --- | --- | --- |
| Parser | Pure JS | Active |
| HTML Export | Dark/Light | Ready |

> All HTML tags in source Markdown are strictly escaped to prevent XSS.
`;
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
function DocIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polyline", { points: "14 2 14 8 20 8" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "8", y1: "13", x2: "16", y2: "13" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "8", y1: "17", x2: "13", y2: "17" })
  ] });
}
function MdPanel({ onClose }) {
  const [filePath, setFilePath] = (0, import_react.useState)("");
  const [markdown, setMarkdown] = (0, import_react.useState)(SAMPLE_MD);
  const [tab, setTab] = (0, import_react.useState)("preview");
  const [notice, setNotice] = (0, import_react.useState)("");
  const html = (0, import_react.useMemo)(() => renderMarkdownHtml(markdown), [markdown]);
  const toc = (0, import_react.useMemo)(() => extractToc(markdown), [markdown]);
  const stats = (0, import_react.useMemo)(() => computeDocStats(markdown), [markdown]);
  const loadFile = async () => {
    if (!filePath.trim()) return;
    const r = await fetch(`/md-preview-api/read?file=${encodeURIComponent(filePath.trim())}`).then((x) => x.json());
    if (r.ok) {
      setMarkdown(r.markdown);
      setNotice(`Loaded ${r.file}`);
    } else {
      setNotice(`Load error: ${r.error}`);
    }
  };
  const downloadHtml = (theme) => {
    const doc = buildStandaloneHtml(markdown, { title: toc[0]?.text || "Document", theme });
    const blob = new Blob([doc], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `preview-${theme}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setNotice(`Exported standalone ${theme} HTML.`);
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mdp-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mdp-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Markdown Preview" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mdp-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: () => downloadHtml("dark"), children: "Dark HTML" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: () => downloadHtml("light"), children: "Light HTML" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mdp-row", style: { marginBottom: 6 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "mdp-input", value: filePath, onChange: (e) => setFilePath(e.target.value), placeholder: "Optional local .md file path..." }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "mdp-primary", onClick: loadFile, children: "Load" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mdp-tabs", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", "aria-pressed": tab === "preview", onClick: () => setTab("preview"), children: "Preview" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", "aria-pressed": tab === "edit", onClick: () => setTab("edit"), children: "Source" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", { type: "button", "aria-pressed": tab === "toc", onClick: () => setTab("toc"), children: [
        "TOC (",
        toc.length,
        ")"
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mdp-meta", children: [
      stats.lines,
      " lines \xB7 ",
      stats.words,
      " words \xB7 ",
      stats.cjk,
      " CJK \xB7 ~",
      stats.readingMinutes,
      " min read"
    ] }),
    tab === "edit" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 10, value: markdown, onChange: (e) => setMarkdown(e.target.value) }),
    tab === "preview" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "mdp-render", dangerouslySetInnerHTML: { __html: html } }),
    tab === "toc" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mdp-toc", children: [
      !toc.length && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", { children: "No headings found." }),
      toc.map((h, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: { paddingLeft: (h.level - 1) * 12 }, children: [
        "\u2022 ",
        h.text
      ] }, i))
    ] }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "mdp-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "mdp-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "mdp-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MdPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "mdp-tbtn", title: "Markdown Preview & TOC", "aria-label": "Markdown Preview", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DocIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = '.mdp-panel { padding:12px; color:#e6edf8; font:12px/1.55 system-ui,-apple-system,sans-serif; }\n.mdp-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }\n.mdp-row { display:flex; align-items:center; gap:6px; }\n.mdp-tabs { display:flex; gap:6px; margin-bottom:6px; }\n.mdp-tabs button[aria-pressed="true"], .mdp-primary { background:#2563eb33!important; border-color:#60a5fa88!important; color:#bfdbfe!important; }\n.mdp-panel button { padding:4px 8px; border-radius:6px; border:1px solid #ffffff24; background:#192338; color:#e6edf8; cursor:pointer; font-size:11px; }\n.mdp-input, .mdp-panel textarea { background:#0e1524; color:#e6edf8; border:1px solid #ffffff28; border-radius:6px; padding:6px 8px; font:11px/1.5 ui-monospace,Consolas,monospace; box-sizing:border-box; }\n.mdp-input { flex:1; }\n.mdp-panel textarea { width:100%; resize:vertical; }\n.mdp-meta { font-size:10px; color:#93a6c8; margin-bottom:6px; }\n.mdp-render { background:#0a0f1a; border:1px solid #ffffff1c; border-radius:8px; padding:10px 12px; max-height:320px; overflow:auto; }\n.mdp-render h1, .mdp-render h2, .mdp-render h3 { margin:8px 0 4px; color:#bfdbfe; }\n.mdp-render pre { background:#121b2d; padding:8px; border-radius:6px; overflow:auto; }\n.mdp-render code { background:#162238; padding:1px 4px; border-radius:4px; font-family:ui-monospace,Consolas,monospace; }\n.mdp-render table { border-collapse:collapse; width:100%; margin:6px 0; font-size:11px; }\n.mdp-render th, .mdp-render td { border:1px solid #ffffff22; padding:4px 7px; text-align:left; }\n.mdp-render blockquote { border-left:3px solid #60a5fa; margin:6px 0; padding-left:10px; color:#9eb0cf; }\n.mdp-toc { background:#0a0f1a; border:1px solid #ffffff1c; border-radius:8px; padding:8px 10px; max-height:280px; overflow:auto; display:flex; flex-direction:column; gap:3px; }\n.mdp-notice { margin-top:8px; padding:6px 8px; border-radius:6px; background:#1c2940; color:#93c5fd; font-size:11px; }\n.mdp-mask { position:fixed; inset:0; z-index:9998; background:#00000070; display:grid; place-items:center; padding:16px; }\n.mdp-modal { width:min(700px,100%); background:#0f1624; border:1px solid #2b3a59; border-radius:12px; box-shadow:0 16px 48px #000a; }\n.mdp-tbtn { width:28px; height:28px; display:inline-grid; place-items:center; border:0; border-radius:6px; background:transparent; color:inherit; cursor:pointer; }\n.mdp-tbtn:hover { background:#ffffff14; }\n';
    document.head.appendChild(style);
    return () => style.remove();
  }, "markdown-preview: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "MD Preview",
      guide: [{ id: "markdown-preview", order: 30, title: () => "Markdown Preview", description: () => "Offline XSS-safe Markdown previewer, TOC outline & HTML exporter", icon: DocIcon }]
    });
  }, "markdown-preview: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MdPanel, {})
  )), "markdown-preview: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "markdown-preview-modal", order: 52, inject: () => ({ store }) },
    ModalHost
  )), "markdown-preview: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "markdown-preview-trigger", order: 71, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "markdown-preview: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

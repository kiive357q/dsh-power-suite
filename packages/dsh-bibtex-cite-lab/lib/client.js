window.__ModuleLoader__.load({id:"dsh-bibtex-cite-lab",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/bib-core.mjs
function stripBraces(val) {
  let s = String(val || "").trim();
  if (s.startsWith("{") && s.endsWith("}") || s.startsWith('"') && s.endsWith('"')) {
    s = s.slice(1, -1).trim();
  }
  return s.replace(/[{}]/g, "").replace(/\s+/g, " ");
}
function parseBibtex(rawText) {
  const src = String(rawText || "");
  const entries = [];
  let i = 0;
  while (i < src.length) {
    const at = src.indexOf("@", i);
    if (at < 0) break;
    const hdr = /^@([a-zA-Z]+)\s*[{(]\s*([^,\s]+)\s*,/.exec(src.slice(at));
    if (!hdr) {
      i = at + 1;
      continue;
    }
    const type = hdr[1].toLowerCase();
    const key = hdr[2].trim();
    const openIdx = src.indexOf("{", at) >= 0 && (src.indexOf("(", at) < 0 || src.indexOf("{", at) < src.indexOf("(", at)) ? src.indexOf("{", at) : src.indexOf("(", at);
    const openCh = src[openIdx];
    const closeCh = openCh === "{" ? "}" : ")";
    let depth = 0;
    let end = openIdx;
    for (; end < src.length; end += 1) {
      if (src[end] === openCh) depth += 1;
      else if (src[end] === closeCh) {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    const bodyStart = at + hdr[0].length;
    const body = src.slice(bodyStart, end);
    const fields = parseFields(body);
    entries.push({ type, key, fields });
    i = end + 1;
  }
  return entries;
}
function parseFields(body) {
  const fields = {};
  let i = 0;
  while (i < body.length) {
    while (i < body.length && /[\s,]/.test(body[i])) i += 1;
    if (i >= body.length) break;
    const km = /^([a-zA-Z0-9_-]+)\s*=\s*/.exec(body.slice(i));
    if (!km) {
      const nextComma = body.indexOf(",", i);
      if (nextComma < 0) break;
      i = nextComma + 1;
      continue;
    }
    const name = km[1].toLowerCase();
    i += km[0].length;
    let val = "";
    if (body[i] === "{") {
      let depth = 0;
      const start = i;
      while (i < body.length) {
        if (body[i] === "{") depth += 1;
        else if (body[i] === "}") {
          depth -= 1;
          if (depth === 0) {
            i += 1;
            break;
          }
        }
        i += 1;
      }
      val = body.slice(start, i);
    } else if (body[i] === '"') {
      const start = i;
      i += 1;
      while (i < body.length && !(body[i] === '"' && body[i - 1] !== "\\")) i += 1;
      i += 1;
      val = body.slice(start, i);
    } else {
      const start = i;
      while (i < body.length && body[i] !== "," && body[i] !== "\n") i += 1;
      val = body.slice(start, i);
    }
    fields[name] = stripBraces(val);
  }
  return fields;
}
function lintBibtex(entries) {
  const seen = /* @__PURE__ */ new Set();
  const duplicateKeys = [];
  const warnings = [];
  for (const e of entries) {
    if (seen.has(e.key)) duplicateKeys.push(e.key);
    seen.add(e.key);
    for (const req of ["author", "title", "year"]) {
      if (!e.fields[req]) warnings.push(`${e.key}: missing required field "${req}"`);
    }
    if (e.fields.year && !/^\d{4}$/.test(e.fields.year)) {
      warnings.push(`${e.key}: non-standard year "${e.fields.year}"`);
    }
    if (!e.fields.doi && !e.fields.url) {
      warnings.push(`${e.key}: missing DOI or URL (recommended for traceability)`);
    }
  }
  return { count: entries.length, duplicateKeys: [...new Set(duplicateKeys)], warnings };
}
function formatCitation(entry, style = "apa", index = 1) {
  const f = entry.fields || {};
  const authors = (f.author || "Unknown Author").split(/\s+and\s+/i).map((a) => a.trim()).filter(Boolean);
  const authorStr = authors.length > 3 ? `${authors.slice(0, 3).join(", ")}, et al.` : authors.join(", ");
  const year = f.year || "n.d.";
  const title = f.title || "Untitled";
  const venue = f.journal || f.booktitle || f.publisher || "";
  const doi = f.doi ? ` https://doi.org/${f.doi.replace(/^https?:\/\/doi\.org\//i, "")}` : "";
  const st = String(style || "apa").toLowerCase();
  if (st === "ieee") {
    return `[${index}] ${authorStr}, "${title}," ${venue ? `${venue}, ` : ""}${year}.${doi}`.trim();
  }
  if (st === "gbt") {
    const mark = entry.type === "article" ? "[J]" : entry.type === "inproceedings" ? "[C]" : "[M]";
    return `[${index}] ${authorStr}. ${title}${mark}. ${venue ? `${venue}, ` : ""}${year}.${doi}`.trim();
  }
  return `${authorStr} (${year}). ${title}.${venue ? ` ${venue}.` : ""}${doi}`.trim();
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-bibtex-cite-lab";
var TAB_KIND = "bibtex-cite-lab";
var inject = ["slots"];
var SAMPLE_BIB = `@article{vaswani2017attention,
  author = {Vaswani, Ashish and Shazeer, Noam and Parmar, Niki and Uszkoreit, Jakob},
  title = {Attention Is All You Need},
  journal = {Advances in Neural Information Processing Systems},
  year = {2017},
  doi = {10.48550/arXiv.1706.03762}
}`;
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
function BookIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" })
  ] });
}
function BibPanel({ onClose }) {
  const [file, setFile] = (0, import_react.useState)("");
  const [raw, setRaw] = (0, import_react.useState)(SAMPLE_BIB);
  const [style, setStyle] = (0, import_react.useState)("apa");
  const [notice, setNotice] = (0, import_react.useState)("");
  const entries = (0, import_react.useMemo)(() => parseBibtex(raw), [raw]);
  const lint = (0, import_react.useMemo)(() => lintBibtex(entries), [entries]);
  const formatted = (0, import_react.useMemo)(() => entries.map((e, i) => formatCitation(e, style, i + 1)).join("\n\n"), [entries, style]);
  const loadFile = async () => {
    if (!file.trim()) return;
    const r = await fetch(`/bib-lab-api/read?file=${encodeURIComponent(file.trim())}`).then((x) => x.json());
    if (r.ok) {
      setRaw(r.raw);
      setNotice(`Loaded ${r.entries.length} BibTeX entry(s).`);
    } else {
      setNotice(r.error || "Read failed");
    }
  };
  const copyAll = async () => {
    try {
      await navigator.clipboard.writeText(formatted);
      setNotice(`Copied ${entries.length} ${style.toUpperCase()} citation(s).`);
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "bib-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "bib-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "BibTeX & Cite Lab" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "bib-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", { value: style, onChange: (e) => setStyle(e.target.value), children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "apa", children: "APA" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "ieee", children: "IEEE" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "gbt", children: "GB/T 7714" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "bib-primary", onClick: copyAll, children: "Copy" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "bib-row", style: { marginBottom: 6 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "bib-input", value: file, onChange: (e) => setFile(e.target.value), placeholder: "Optional local .bib file path..." }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: loadFile, children: "Load" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 6, value: raw, onChange: (e) => setRaw(e.target.value), placeholder: "Paste @article{...} BibTeX entries..." }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "bib-meta", children: [
      "Entries: ",
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: lint.count }),
      " \xB7 Duplicates: ",
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: lint.duplicateKeys.length }),
      " \xB7 Warnings: ",
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: lint.warnings.length })
    ] }),
    lint.warnings.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "bib-warn", children: lint.warnings.slice(0, 4).map((w, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
      "\u26A0 ",
      w
    ] }, i)) }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "bib-out", children: formatted || "No valid BibTeX entries parsed." }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "bib-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "bib-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "bib-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(BibPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "bib-tbtn", title: "BibTeX & Citation Lab", "aria-label": "BibTeX Lab", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(BookIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".bib-panel { padding:12px; color:#e6edf8; font:12px/1.5 system-ui,-apple-system,sans-serif; }\n.bib-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }\n.bib-row { display:flex; align-items:center; gap:6px; }\n.bib-input, .bib-panel select, .bib-panel textarea { background:#0e1524; color:#e6edf8; border:1px solid #ffffff28; border-radius:6px; padding:5px 8px; font:inherit; box-sizing:border-box; }\n.bib-input { flex:1; }\n.bib-panel textarea { width:100%; font:11px/1.45 ui-monospace,Consolas,monospace; margin-bottom:6px; resize:vertical; }\n.bib-panel button { padding:4px 8px; border-radius:6px; border:1px solid #ffffff24; background:#192338; color:#e6edf8; cursor:pointer; font-size:11px; }\n.bib-primary { background:#2563eb33!important; border-color:#60a5fa88!important; color:#bfdbfe!important; }\n.bib-meta { font-size:11px; color:#9eb0cf; margin-bottom:6px; }\n.bib-warn { padding:6px 8px; border-radius:6px; background:#33260f; color:#fde68a; font-size:11px; margin-bottom:6px; }\n.bib-out { background:#0a0f1a; border:1px solid #ffffff1c; border-radius:8px; padding:9px; margin:0; max-height:220px; overflow:auto; white-space:pre-wrap; font:11px/1.5 system-ui,sans-serif; }\n.bib-notice { margin-top:8px; padding:6px 8px; border-radius:6px; background:#1c2940; color:#93c5fd; font-size:11px; }\n.bib-mask { position:fixed; inset:0; z-index:9998; background:#00000070; display:grid; place-items:center; padding:16px; }\n.bib-modal { width:min(660px,100%); background:#0f1624; border:1px solid #2b3a59; border-radius:12px; box-shadow:0 16px 48px #000a; }\n.bib-tbtn { width:28px; height:28px; display:inline-grid; place-items:center; border:0; border-radius:6px; background:transparent; color:inherit; cursor:pointer; }\n.bib-tbtn:hover { background:#ffffff14; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "bibtex-cite-lab: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "BibTeX",
      guide: [{ id: "bibtex-cite-lab", order: 36, title: () => "BibTeX & Cite Lab", description: () => "Offline BibTeX linter & APA/IEEE/GB-T 7714 citation formatter", icon: BookIcon }]
    });
  }, "bibtex-cite-lab: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(BibPanel, {})
  )), "bibtex-cite-lab: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "bibtex-cite-lab-modal", order: 58, inject: () => ({ store }) },
    ModalHost
  )), "bibtex-cite-lab: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "bibtex-cite-lab-trigger", order: 65, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "bibtex-cite-lab: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

window.__ModuleLoader__.load({id:"dsh-markdown-table-lab",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/mdtbl-core.mjs
function displayWidth(str) {
  let w = 0;
  for (const ch of String(str ?? "")) {
    const cp = ch.codePointAt(0);
    const wide = cp >= 4352 && cp <= 4447 || cp >= 11904 && cp <= 42191 || cp >= 44032 && cp <= 55203 || cp >= 63744 && cp <= 64255 || cp >= 65280 && cp <= 65376;
    w += wide ? 2 : 1;
  }
  return w;
}
function padCell(str, width, align) {
  const diff = Math.max(0, width - displayWidth(str));
  if (align === "right") return " ".repeat(diff) + str;
  if (align === "center") {
    const l = Math.floor(diff / 2);
    return " ".repeat(l) + str + " ".repeat(diff - l);
  }
  return str + " ".repeat(diff);
}
function splitPipeRow(line) {
  let s = line.trim();
  if (s.startsWith("|")) s = s.slice(1);
  if (s.endsWith("|")) s = s.slice(0, -1);
  return s.split("|").map((c) => c.trim());
}
function isSeparatorRow(cells) {
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}
function parseMarkdownTable(rawText) {
  const lines = String(rawText ?? "").split(/\r?\n/).map((l) => l.trim()).filter((l) => l.includes("|"));
  if (!lines.length) throw new Error("No pipe-delimited Markdown table rows found");
  const parsed = lines.map(splitPipeRow);
  const headers = parsed[0];
  let aligns = headers.map(() => "left");
  let startIdx = 1;
  if (parsed.length > 1 && isSeparatorRow(parsed[1])) {
    aligns = parsed[1].map((cell) => {
      const l = cell.startsWith(":");
      const r = cell.endsWith(":");
      if (l && r) return "center";
      if (r) return "right";
      return "left";
    });
    startIdx = 2;
  }
  const colCount = Math.max(headers.length, ...parsed.slice(startIdx).map((r) => r.length));
  while (headers.length < colCount) headers.push(`Col${headers.length + 1}`);
  while (aligns.length < colCount) aligns.push("left");
  const rows = parsed.slice(startIdx).map((r) => {
    const out = r.slice(0, colCount);
    while (out.length < colCount) out.push("");
    return out;
  });
  return { headers, aligns, rows };
}
function formatMarkdownTable(tbl) {
  const widths = tbl.headers.map(
    (h, i) => Math.max(3, displayWidth(h), ...tbl.rows.map((r) => displayWidth(r[i] ?? "")))
  );
  const fmtRow = (cells) => `| ${cells.map((c, i) => padCell(c ?? "", widths[i], tbl.aligns[i])).join(" | ")} |`;
  const sep = `| ${widths.map((w, i) => {
    const a = tbl.aligns[i];
    if (a === "center") return `:${"-".repeat(Math.max(1, w - 2))}:`;
    if (a === "right") return `${"-".repeat(Math.max(2, w - 1))}:`;
    return "-".repeat(w);
  }).join(" | ")} |`;
  return [fmtRow(tbl.headers), sep, ...tbl.rows.map(fmtRow)].join("\n");
}
function escapeLatex(s) {
  return String(s ?? "").replace(/([%&#_{}$])/g, "\\$1");
}
function tableToLatexBooktabs(tbl) {
  const colSpec = tbl.aligns.map((a) => a === "right" ? "r" : a === "center" ? "c" : "l").join("");
  const lines = [
    `\\begin{tabular}{${colSpec}}`,
    "  \\toprule",
    `  ${tbl.headers.map((h) => `\\textbf{${escapeLatex(h)}}`).join(" & ")} \\\\`,
    "  \\midrule",
    ...tbl.rows.map((r) => `  ${r.map(escapeLatex).join(" & ")} \\\\`),
    "  \\bottomrule",
    "\\end{tabular}"
  ];
  return lines.join("\n");
}
function tableToJson(tbl) {
  return JSON.stringify(
    tbl.rows.map((r) => {
      const obj = {};
      tbl.headers.forEach((h, i) => {
        obj[h] = r[i] ?? "";
      });
      return obj;
    }),
    null,
    2
  );
}
function sortTableRows(tbl, colIndex, asc = true) {
  const rows = [...tbl.rows].sort((a, b) => {
    const av = a[colIndex] ?? "";
    const bv = b[colIndex] ?? "";
    const an = Number(av);
    const bn = Number(bv);
    const cmp = Number.isFinite(an) && Number.isFinite(bn) && av !== "" && bv !== "" ? an - bn : av.localeCompare(bv);
    return asc ? cmp : -cmp;
  });
  return { ...tbl, rows };
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-markdown-table-lab";
var TAB_KIND = "markdown-table-lab";
var inject = ["slots"];
var SAMPLE_MD = `| Model | Params | Accuracy (%) | Latency (ms) |
| :--- | :---: | ---: | ---: |
| Model_A | 7B | 84.2 | 18.5 |
| \u6A21\u578B_B | 14B | 91.7 | 31.2 |
| Model_C | 32B | 94.5 | 54.0 |`;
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
function TableGridIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "3", y: "4", width: "18", height: "16", rx: "2" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "3", y1: "10", x2: "21", y2: "10" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "3", y1: "15", x2: "21", y2: "15" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "9", y1: "4", x2: "9", y2: "20" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "15", y1: "4", x2: "15", y2: "20" })
  ] });
}
function MdTablePanel({ onClose }) {
  const [md, setMd] = (0, import_react.useState)(SAMPLE_MD);
  const [format, setFormat] = (0, import_react.useState)("markdown");
  const [sortCol, setSortCol] = (0, import_react.useState)(-1);
  const [notice, setNotice] = (0, import_react.useState)("");
  const state = (0, import_react.useMemo)(() => {
    try {
      let tbl = parseMarkdownTable(md);
      if (sortCol >= 0 && sortCol < tbl.headers.length) tbl = sortTableRows(tbl, sortCol, false);
      const output = format === "latex" ? tableToLatexBooktabs(tbl) : format === "json" ? tableToJson(tbl) : formatMarkdownTable(tbl);
      return { ok: true, tbl, output };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }, [md, format, sortCol]);
  const copyOut = async () => {
    if (!state.ok) return;
    try {
      await navigator.clipboard.writeText(state.output);
      setNotice(`Copied ${format.toUpperCase()} table.`);
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mdt-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mdt-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Markdown Table & LaTeX Lab" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mdt-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "mdt-primary", onClick: copyOut, children: "Copy" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 6, value: md, onChange: (e) => setMd(e.target.value), spellCheck: false }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mdt-row", children: [
      ["markdown", "latex", "json"].map((f) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: format === f ? "mdt-primary" : "", onClick: () => setFormat(f), children: f.toUpperCase() }, f)),
      state.ok && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", { value: sortCol, onChange: (e) => setSortCol(Number(e.target.value)), children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: -1, children: "Original Order" }),
        state.tbl.headers.map((h, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", { value: i, children: [
          "Sort desc: ",
          h
        ] }, i))
      ] })
    ] }),
    !state.ok ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "mdt-err", children: state.error }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "mdt-pre", children: state.output }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "mdt-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "mdt-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "mdt-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MdTablePanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "mdt-tbtn", title: "CJK-Aligned Markdown Table & LaTeX Booktabs Converter", "aria-label": "Markdown Table", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TableGridIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".mdt-tbtn {\n  display: inline-flex; align-items: center; justify-content: center;\n  width: 28px; height: 28px; border: 0; border-radius: 6px;\n  background: transparent; color: inherit; cursor: pointer;\n}\n.mdt-tbtn:hover { background: rgba(128,128,128,.16); }\n.mdt-mask {\n  position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;\n  background: rgba(10,12,18,.56); backdrop-filter: blur(2px);\n}\n.mdt-modal {\n  width: min(740px, 94vw); max-height: 86vh; overflow: auto; border-radius: 12px;\n  background: var(--bg-primary, #14171f); color: var(--text-primary, #e7eaf0);\n  border: 1px solid rgba(148,163,184,.25); padding: 14px;\n}\n.mdt-panel { display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; }\n.mdt-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }\n.mdt-row { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }\n.mdt-panel textarea, .mdt-panel select {\n  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n  font-size: 12px; padding: 6px 8px; border-radius: 6px; border: 1px solid rgba(148,163,184,.28);\n  background: rgba(15,23,42,.38); color: inherit;\n}\n.mdt-panel textarea { width: 100%; box-sizing: border-box; }\n.mdt-panel button {\n  border: 1px solid rgba(148,163,184,.3); border-radius: 6px; padding: 3px 9px;\n  background: rgba(148,163,184,.12); color: inherit; cursor: pointer; font-size: 12px;\n}\n.mdt-panel button.mdt-primary { background: #2563eb; border-color: #2563eb; color: #fff; }\n.mdt-err { color: #f87171; padding: 6px 8px; border-radius: 6px; background: rgba(239,68,68,.14); }\n.mdt-pre {\n  margin: 0; padding: 10px; border-radius: 8px; max-height: 280px; overflow: auto;\n  background: rgba(15,23,42,.5); border: 1px solid rgba(148,163,184,.2);\n  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.5px;\n}\n.mdt-notice { font-size: 11.5px; color: #38bdf8; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "markdown-table-lab: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "MD Table",
      guide: [{ id: "markdown-table-lab", order: 74, title: () => "Markdown Table Lab", description: () => "CJK-aligned GFM formatter, numeric sorter & LaTeX booktabs exporter", icon: TableGridIcon }]
    });
  }, "markdown-table-lab: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MdTablePanel, {})
  )), "markdown-table-lab: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "markdown-table-lab-modal", order: 96, inject: () => ({ store }) },
    ModalHost
  )), "markdown-table-lab: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "markdown-table-lab-trigger", order: 27, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "markdown-table-lab: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

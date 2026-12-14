window.__ModuleLoader__.load({id:"dsh-csv-table-lab",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/csv-core.mjs
function parseCsv(text, delimiter) {
  const raw = String(text ?? "").replace(/^\ufeff/, "");
  if (!raw.trim()) return { headers: [], rows: [], delimiter: "," };
  const firstLine = raw.split(/\r?\n/, 1)[0] || "";
  const delim = delimiter || (firstLine.includes("	") && !firstLine.includes(",") ? "	" : ",");
  const matrix = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (inQuotes) {
      if (ch === '"') {
        if (raw[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delim) {
      row.push(field);
      field = "";
    } else if (ch === "\r") {
      if (raw[i + 1] === "\n") i += 1;
      row.push(field);
      matrix.push(row);
      row = [];
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      matrix.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    matrix.push(row);
  }
  const nonEmpty = matrix.filter((r) => r.some((cell) => cell.trim() !== ""));
  if (!nonEmpty.length) return { headers: [], rows: [], delimiter: delim };
  const headers = nonEmpty[0].map((h, i) => h.trim() || `col_${i + 1}`);
  const rows = nonEmpty.slice(1).map((r) => headers.map((_, i) => r[i] ?? ""));
  return { headers, rows, delimiter: delim };
}
function profileColumns(parsed) {
  const { headers, rows } = parsed;
  return headers.map((name, colIdx) => {
    const vals = rows.map((r) => String(r[colIdx] ?? "").trim());
    const nonEmpty = vals.filter(Boolean);
    const nums = nonEmpty.map(Number).filter((n) => Number.isFinite(n));
    const isNumeric = nonEmpty.length > 0 && nums.length === nonEmpty.length;
    if (isNumeric) {
      const sum = nums.reduce((a, b) => a + b, 0);
      return {
        name,
        type: "number",
        count: nonEmpty.length,
        nulls: vals.length - nonEmpty.length,
        min: Math.min(...nums),
        max: Math.max(...nums),
        sum: Number(sum.toFixed(4)),
        mean: Number((sum / nums.length).toFixed(4))
      };
    }
    return {
      name,
      type: "string",
      count: nonEmpty.length,
      nulls: vals.length - nonEmpty.length,
      unique: new Set(nonEmpty).size
    };
  });
}
function csvToMarkdown(parsed, limit = 50) {
  if (!parsed.headers.length) return "_Empty table_";
  const esc = (v) => String(v ?? "").replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
  const head = `| ${parsed.headers.map(esc).join(" | ")} |`;
  const sep = `| ${parsed.headers.map(() => "---").join(" | ")} |`;
  const body = parsed.rows.slice(0, limit).map((r) => `| ${r.map(esc).join(" | ")} |`);
  return [head, sep, ...body].join("\n");
}
function csvToJsonObjects(parsed) {
  return parsed.rows.map((r) => {
    const obj = {};
    parsed.headers.forEach((h, i) => {
      const raw = r[i] ?? "";
      obj[h] = raw !== "" && !Number.isNaN(Number(raw)) && /^-?\d+(\.\d+)?$/.test(raw.trim()) ? Number(raw) : raw;
    });
    return obj;
  });
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-csv-table-lab";
var TAB_KIND = "csv-table-lab";
var inject = ["slots"];
var SAMPLE_CSV = `model,tier,latency_ms,cost_per_1m
local-npu,L0,18.4,0
local-smart,L1,62.1,0
deepseek-chat,Cloud,410.5,0.27
claude-sonnet,Cloud,690.0,3.00`;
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
function TableIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "3", y: "3", width: "18", height: "18", rx: "2" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "3", y1: "9", x2: "21", y2: "9" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "3", y1: "15", x2: "21", y2: "15" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "9", y1: "3", x2: "9", y2: "21" })
  ] });
}
function CsvPanel({ onClose }) {
  const [file, setFile] = (0, import_react.useState)("");
  const [raw, setRaw] = (0, import_react.useState)(SAMPLE_CSV);
  const [query, setQuery] = (0, import_react.useState)("");
  const [tab, setTab] = (0, import_react.useState)("table");
  const [notice, setNotice] = (0, import_react.useState)("");
  const parsed = (0, import_react.useMemo)(() => parseCsv(raw), [raw]);
  const profile = (0, import_react.useMemo)(() => profileColumns(parsed), [parsed]);
  const filteredRows = (0, import_react.useMemo)(() => {
    const q = query.trim().toLowerCase();
    if (!q) return parsed.rows;
    return parsed.rows.filter((r) => r.some((cell) => String(cell).toLowerCase().includes(q)));
  }, [parsed, query]);
  const loadFile = async () => {
    if (!file.trim()) return;
    const r = await fetch(`/csv-lab-api/read?file=${encodeURIComponent(file.trim())}`).then((x) => x.json());
    if (r.ok) {
      setRaw(r.raw);
      setNotice(`Loaded ${r.rowCount} rows.`);
    } else {
      setNotice(r.error || "Failed to read CSV");
    }
  };
  const copyAs = async (kind) => {
    const txt = kind === "md" ? csvToMarkdown({ headers: parsed.headers, rows: filteredRows }, 100) : JSON.stringify(csvToJsonObjects({ headers: parsed.headers, rows: filteredRows }), null, 2);
    try {
      await navigator.clipboard.writeText(txt);
      setNotice(`Copied ${kind.toUpperCase()} (${filteredRows.length} rows).`);
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "csv-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "csv-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "CSV Table Lab" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "csv-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: () => copyAs("md"), children: "Copy MD" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: () => copyAs("json"), children: "Copy JSON" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "csv-row", style: { marginBottom: 6 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "csv-input", value: file, onChange: (e) => setFile(e.target.value), placeholder: "Optional local .csv / .tsv path..." }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "csv-primary", onClick: loadFile, children: "Load" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "csv-tabs", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", { type: "button", "aria-pressed": tab === "table", onClick: () => setTab("table"), children: [
        "Table (",
        filteredRows.length,
        ")"
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", { type: "button", "aria-pressed": tab === "stats", onClick: () => setTab("stats"), children: [
        "Stats (",
        profile.length,
        ")"
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", "aria-pressed": tab === "raw", onClick: () => setTab("raw"), children: "Source" })
    ] }),
    tab === "table" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "csv-input", style: { width: "100%", marginBottom: 6 }, value: query, onChange: (e) => setQuery(e.target.value), placeholder: "Filter rows..." }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "csv-wrap", children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tr", { children: parsed.headers.map((h, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", { children: h }, i)) }) }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", { children: filteredRows.slice(0, 100).map((r, ri) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tr", { children: r.map((cell, ci) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", { children: cell }, ci)) }, ri)) })
      ] }) })
    ] }),
    tab === "stats" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "csv-stats", children: profile.map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "csv-card", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: c.name }),
      " ",
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("small", { children: [
        "(",
        c.type,
        ")"
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { children: c.type === "number" ? `min ${c.min} \xB7 max ${c.max} \xB7 mean ${c.mean} \xB7 sum ${c.sum}` : `count ${c.count} \xB7 unique ${c.unique} \xB7 nulls ${c.nulls}` })
    ] }, c.name)) }),
    tab === "raw" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 8, value: raw, onChange: (e) => setRaw(e.target.value) }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "csv-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "csv-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "csv-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CsvPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "csv-tbtn", title: "CSV Table & Stats Lab", "aria-label": "CSV Table Lab", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TableIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = '.csv-panel { padding:12px; color:#e6edf8; font:12px/1.5 system-ui,-apple-system,sans-serif; }\n.csv-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }\n.csv-row { display:flex; align-items:center; gap:6px; }\n.csv-tabs { display:flex; gap:6px; margin-bottom:8px; }\n.csv-tabs button[aria-pressed="true"], .csv-primary { background:#2563eb33!important; border-color:#60a5fa88!important; color:#bfdbfe!important; }\n.csv-panel button { padding:4px 8px; border-radius:6px; border:1px solid #ffffff24; background:#192338; color:#e6edf8; cursor:pointer; font-size:11px; }\n.csv-input, .csv-panel textarea { background:#0e1524; color:#e6edf8; border:1px solid #ffffff28; border-radius:6px; padding:5px 8px; font:inherit; box-sizing:border-box; }\n.csv-input { flex:1; }\n.csv-panel textarea { width:100%; font:11px/1.45 ui-monospace,Consolas,monospace; }\n.csv-wrap { max-height:260px; overflow:auto; border:1px solid #ffffff1c; border-radius:8px; background:#0a0f1a; }\n.csv-wrap table { width:100%; border-collapse:collapse; font-size:11px; }\n.csv-wrap th, .csv-wrap td { padding:5px 7px; border-bottom:1px solid #ffffff14; text-align:left; white-space:nowrap; }\n.csv-wrap th { background:#131d30; color:#93c5fd; position:sticky; top:0; }\n.csv-stats { display:flex; flex-direction:column; gap:6px; max-height:260px; overflow:auto; }\n.csv-card { padding:7px 9px; border-radius:6px; border:1px solid #ffffff1a; background:#11192a; }\n.csv-card small { color:#93a6c8; }\n.csv-notice { margin-top:8px; padding:6px 8px; border-radius:6px; background:#1c2940; color:#93c5fd; font-size:11px; }\n.csv-mask { position:fixed; inset:0; z-index:9998; background:#00000070; display:grid; place-items:center; padding:16px; }\n.csv-modal { width:min(700px,100%); background:#0f1624; border:1px solid #2b3a59; border-radius:12px; box-shadow:0 16px 48px #000a; }\n.csv-tbtn { width:28px; height:28px; display:inline-grid; place-items:center; border:0; border-radius:6px; background:transparent; color:inherit; cursor:pointer; }\n.csv-tbtn:hover { background:#ffffff14; }\n';
    document.head.appendChild(style);
    return () => style.remove();
  }, "csv-table-lab: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "CSV Lab",
      guide: [{ id: "csv-table-lab", order: 33, title: () => "CSV Table Lab", description: () => "Offline CSV/TSV viewer, column stats & Markdown/JSON converter", icon: TableIcon }]
    });
  }, "csv-table-lab: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CsvPanel, {})
  )), "csv-table-lab: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "csv-table-lab-modal", order: 55, inject: () => ({ store }) },
    ModalHost
  )), "csv-table-lab: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "csv-table-lab-trigger", order: 68, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "csv-table-lab: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

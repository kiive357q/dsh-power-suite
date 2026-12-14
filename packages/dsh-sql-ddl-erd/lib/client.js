window.__ModuleLoader__.load({id:"dsh-sql-ddl-erd",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/ddl-core.mjs
function stripSqlComments(sql) {
  return String(sql ?? "").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/--[^\n]*/g, "");
}
function unquoteIdent(s) {
  return String(s ?? "").trim().replace(/^["`\[\]]+|["`\[\]]+$/g, "").split(".").pop();
}
function splitTopLevelCommas(body) {
  const parts = [];
  let cur = "";
  let depth = 0;
  let inSingle = false;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch === "'" && body[i - 1] !== "\\") {
      inSingle = !inSingle;
      cur += ch;
      continue;
    }
    if (!inSingle) {
      if (ch === "(") depth++;
      else if (ch === ")") depth = Math.max(0, depth - 1);
      else if (ch === "," && depth === 0) {
        if (cur.trim()) parts.push(cur.trim());
        cur = "";
        continue;
      }
    }
    cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}
function parseSqlDdl(rawSql) {
  const src = stripSqlComments(rawSql);
  const tables = [];
  const relations = [];
  const createRe = /CREATE\s+(?:TEMP(?:ORARY)?\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([A-Za-z0-9_."`\[\]]+)\s*\(/gi;
  let m;
  while ((m = createRe.exec(src)) !== null) {
    const tableName = unquoteIdent(m[1]);
    let idx = createRe.lastIndex;
    let depth = 1;
    while (idx < src.length && depth > 0) {
      if (src[idx] === "(") depth++;
      else if (src[idx] === ")") depth--;
      idx++;
    }
    const body = src.slice(createRe.lastIndex, idx - 1);
    const items = splitTopLevelCommas(body);
    const cols = [];
    const colMap = /* @__PURE__ */ new Map();
    for (const item of items) {
      const upper = item.toUpperCase();
      if (/^(?:CONSTRAINT\s+\S+\s+)?PRIMARY\s+KEY\s*\(([^)]+)\)/i.test(item)) {
        const pkMatch = /PRIMARY\s+KEY\s*\(([^)]+)\)/i.exec(item);
        for (const c of pkMatch[1].split(",").map(unquoteIdent)) {
          if (colMap.has(c)) colMap.get(c).pk = true;
        }
        continue;
      }
      if (/^(?:CONSTRAINT\s+\S+\s+)?FOREIGN\s+KEY\s*\(([^)]+)\)\s*REFERENCES\s+([A-Za-z0-9_."`\[\]]+)\s*(?:\(([^)]+)\))?/i.test(item)) {
        const fkMatch = /FOREIGN\s+KEY\s*\(([^)]+)\)\s*REFERENCES\s+([A-Za-z0-9_."`\[\]]+)\s*(?:\(([^)]+)\))?/i.exec(item);
        const colName = unquoteIdent(fkMatch[1]);
        const refTable = unquoteIdent(fkMatch[2]);
        const refCol = unquoteIdent(fkMatch[3] || "id");
        if (colMap.has(colName)) colMap.get(colName).fk = { table: refTable, column: refCol };
        relations.push({ fromTable: tableName, fromCol: colName, toTable: refTable, toCol: refCol });
        continue;
      }
      if (/^(?:CONSTRAINT|UNIQUE|CHECK|INDEX|KEY)\b/i.test(upper)) continue;
      const cm = /^([A-Za-z0-9_"`\[\]]+)\s+([A-Za-z0-9_]+(?:\s*\([^)]*\))?)(.*)$/s.exec(item);
      if (!cm) continue;
      const name = unquoteIdent(cm[1]);
      const sqlType = cm[2].replace(/\s+/g, "");
      const rest = cm[3] || "";
      const pk = /\bPRIMARY\s+KEY\b/i.test(rest);
      const notNull = pk || /\bNOT\s+NULL\b/i.test(rest);
      const unique = /\bUNIQUE\b/i.test(rest);
      let fk = null;
      const refMatch = /\bREFERENCES\s+([A-Za-z0-9_."`\[\]]+)\s*(?:\(([^)]+)\))?/i.exec(rest);
      if (refMatch) {
        fk = { table: unquoteIdent(refMatch[1]), column: unquoteIdent(refMatch[2] || "id") };
        relations.push({ fromTable: tableName, fromCol: name, toTable: fk.table, toCol: fk.column });
      }
      const colObj = { name, type: sqlType, pk, notNull, unique, fk };
      cols.push(colObj);
      colMap.set(name, colObj);
    }
    tables.push({ name: tableName, columns: cols });
  }
  return { tables, relations };
}
function ddlToMermaidErd(parsed) {
  const lines = ["erDiagram"];
  for (const t of parsed.tables) {
    lines.push(`  ${t.name} {`);
    for (const c of t.columns) {
      const cleanType = c.type.replace(/[^A-Za-z0-9_]/g, "_");
      const badges = [];
      if (c.pk) badges.push("PK");
      if (c.fk) badges.push("FK");
      if (c.unique && !c.pk) badges.push("UK");
      lines.push(`    ${cleanType} ${c.name}${badges.length ? ` ${badges.join(",")}` : ""}`);
    }
    lines.push("  }");
  }
  for (const r of parsed.relations) {
    lines.push(`  ${r.toTable} ||--o{ ${r.fromTable} : "${r.fromCol}"`);
  }
  return lines.join("\n");
}
function sqlTypeToTs(sqlType) {
  const base = String(sqlType).toLowerCase().replace(/\(.*\)$/, "");
  if (["int", "integer", "bigint", "smallint", "tinyint", "serial", "bigserial", "real", "float", "double", "numeric", "decimal"].includes(base)) return "number";
  if (["bool", "boolean"].includes(base)) return "boolean";
  if (["json", "jsonb"].includes(base)) return "Record<string, unknown>";
  if (["bytea", "blob", "binary"].includes(base)) return "Uint8Array";
  return "string";
}
function toPascal(name) {
  return String(name).split(/[^A-Za-z0-9]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join("");
}
function ddlToTypeScript(parsed) {
  return parsed.tables.map((t) => {
    const lines = [`export interface ${toPascal(t.name)}Row {`];
    for (const c of t.columns) {
      const tsType = sqlTypeToTs(c.type);
      lines.push(`  ${c.name}: ${c.notNull ? tsType : `${tsType} | null`};`);
    }
    lines.push("}");
    return lines.join("\n");
  }).join("\n\n");
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-sql-ddl-erd";
var TAB_KIND = "sql-ddl-erd";
var inject = ["slots"];
var SAMPLE_SQL = `CREATE TABLE users (
  id BIGSERIAL PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  active BOOLEAN NOT NULL
);

CREATE TABLE orders (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  total DECIMAL(10, 2) NOT NULL,
  note TEXT
);`;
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
function ErdIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "3", y: "4", width: "7", height: "7", rx: "1" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "14", y: "13", width: "7", height: "7", rx: "1" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M10 7.5h4.5v5.5" })
  ] });
}
function DdlErdPanel({ onClose }) {
  const [sql, setSql] = (0, import_react.useState)(SAMPLE_SQL);
  const [tab, setTab] = (0, import_react.useState)("mermaid");
  const [notice, setNotice] = (0, import_react.useState)("");
  const parsed = (0, import_react.useMemo)(() => parseSqlDdl(sql), [sql]);
  const output = (0, import_react.useMemo)(
    () => tab === "mermaid" ? ddlToMermaidErd(parsed) : ddlToTypeScript(parsed),
    [parsed, tab]
  );
  const copyOut = async () => {
    try {
      await navigator.clipboard.writeText(output);
      setNotice(`Copied ${tab} output.`);
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ddl-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ddl-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "SQL DDL \u2192 ERD & TS" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ddl-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: tab === "mermaid" ? "ddl-primary" : "", onClick: () => setTab("mermaid"), children: "Mermaid ERD" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: tab === "ts" ? "ddl-primary" : "", onClick: () => setTab("ts"), children: "TypeScript" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: copyOut, children: "Copy" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 8, value: sql, onChange: (e) => setSql(e.target.value), spellCheck: false }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ddl-meta", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
        "Tables: ",
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: parsed.tables.length })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
        "Foreign Keys: ",
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: parsed.relations.length })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "ddl-pre", children: output }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ddl-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ddl-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ddl-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DdlErdPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "ddl-tbtn", title: "SQL CREATE TABLE to Mermaid ERD & TypeScript DTOs", "aria-label": "SQL DDL ERD", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ErdIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".ddl-tbtn {\n  display: inline-flex; align-items: center; justify-content: center;\n  width: 28px; height: 28px; border: 0; border-radius: 6px;\n  background: transparent; color: inherit; cursor: pointer;\n}\n.ddl-tbtn:hover { background: rgba(128,128,128,.16); }\n.ddl-mask {\n  position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;\n  background: rgba(10,12,18,.56); backdrop-filter: blur(2px);\n}\n.ddl-modal {\n  width: min(740px, 94vw); max-height: 86vh; overflow: auto; border-radius: 12px;\n  background: var(--bg-primary, #14171f); color: var(--text-primary, #e7eaf0);\n  border: 1px solid rgba(148,163,184,.25); padding: 14px;\n}\n.ddl-panel { display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; }\n.ddl-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }\n.ddl-row { display: flex; align-items: center; gap: 6px; }\n.ddl-panel textarea {\n  width: 100%; box-sizing: border-box; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n  font-size: 12px; padding: 8px; border-radius: 6px; border: 1px solid rgba(148,163,184,.28);\n  background: rgba(15,23,42,.38); color: inherit;\n}\n.ddl-panel button {\n  border: 1px solid rgba(148,163,184,.3); border-radius: 6px; padding: 3px 9px;\n  background: rgba(148,163,184,.12); color: inherit; cursor: pointer; font-size: 12px;\n}\n.ddl-panel button.ddl-primary { background: #2563eb; border-color: #2563eb; color: #fff; }\n.ddl-meta { display: flex; gap: 12px; font-size: 12px; opacity: .88; }\n.ddl-pre {\n  margin: 0; padding: 10px; border-radius: 8px; max-height: 280px; overflow: auto;\n  background: rgba(15,23,42,.5); border: 1px solid rgba(148,163,184,.2);\n  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.5px;\n}\n.ddl-notice { font-size: 11.5px; color: #38bdf8; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "sql-ddl-erd: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "SQL \u2192 ERD",
      guide: [{ id: "sql-ddl-erd", order: 73, title: () => "SQL DDL \u2192 ERD & TS", description: () => "Parse CREATE TABLE DDL into Mermaid erDiagram & TypeScript DTOs", icon: ErdIcon }]
    });
  }, "sql-ddl-erd: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DdlErdPanel, {})
  )), "sql-ddl-erd: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "sql-ddl-erd-modal", order: 95, inject: () => ({ store }) },
    ModalHost
  )), "sql-ddl-erd: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "sql-ddl-erd-trigger", order: 28, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "sql-ddl-erd: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

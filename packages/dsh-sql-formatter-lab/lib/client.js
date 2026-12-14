window.__ModuleLoader__.load({id:"dsh-sql-formatter-lab",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/sql-core.mjs
var MAJOR_CLAUSES = [
  "LEFT OUTER JOIN",
  "RIGHT OUTER JOIN",
  "FULL OUTER JOIN",
  "LEFT JOIN",
  "RIGHT JOIN",
  "INNER JOIN",
  "CROSS JOIN",
  "FULL JOIN",
  "ORDER BY",
  "GROUP BY",
  "PARTITION BY",
  "UNION ALL",
  "SELECT",
  "FROM",
  "WHERE",
  "HAVING",
  "LIMIT",
  "OFFSET",
  "INSERT INTO",
  "VALUES",
  "UPDATE",
  "SET",
  "DELETE FROM",
  "RETURNING",
  "UNION",
  "EXCEPT",
  "INTERSECT",
  "WITH",
  "ON"
];
var KEYWORDS = /* @__PURE__ */ new Set([
  "SELECT",
  "FROM",
  "WHERE",
  "AND",
  "OR",
  "NOT",
  "IN",
  "IS",
  "NULL",
  "AS",
  "ON",
  "JOIN",
  "LEFT",
  "RIGHT",
  "INNER",
  "OUTER",
  "FULL",
  "CROSS",
  "GROUP",
  "BY",
  "ORDER",
  "ASC",
  "DESC",
  "HAVING",
  "LIMIT",
  "OFFSET",
  "UNION",
  "ALL",
  "DISTINCT",
  "CASE",
  "WHEN",
  "THEN",
  "ELSE",
  "END",
  "INSERT",
  "INTO",
  "VALUES",
  "UPDATE",
  "SET",
  "DELETE",
  "CREATE",
  "TABLE",
  "INDEX",
  "VIEW",
  "DROP",
  "ALTER",
  "TRUNCATE",
  "WITH",
  "RETURNING",
  "EXISTS",
  "BETWEEN",
  "LIKE",
  "ILIKE"
]);
function formatSql(rawSql, { uppercase = true } = {}) {
  const src = String(rawSql || "").trim();
  if (!src) return "";
  const literals = [];
  let s = src.replace(/'(?:''|[^'])*'/g, (m) => {
    const idx = literals.push(m) - 1;
    return `\0STR${idx}\0`;
  });
  s = s.replace(/\s+/g, " ").trim();
  if (uppercase) {
    s = s.replace(/\b([A-Za-z_]+)\b/g, (m) => KEYWORDS.has(m.toUpperCase()) ? m.toUpperCase() : m);
  }
  for (const clause of MAJOR_CLAUSES) {
    const re = new RegExp(`\\s+(${clause.replaceAll(" ", "\\s+")})\\b`, "gi");
    s = s.replace(re, (_m, matched) => `
${uppercase ? matched.toUpperCase() : matched}`);
  }
  s = s.replace(/\s+(AND|OR)\b/gi, (_m, kw) => `
  ${uppercase ? kw.toUpperCase() : kw}`);
  s = s.replace(/;\s*/g, ";\n\n");
  s = s.replace(/\x00STR(\d+)\x00/g, (_m, idx) => literals[Number(idx)]);
  return s.trim();
}
function minifySql(rawSql) {
  const literals = [];
  let s = String(rawSql || "").replace(/--[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
  s = s.replace(/'(?:''|[^'])*'/g, (m) => {
    const idx = literals.push(m) - 1;
    return `\0STR${idx}\0`;
  });
  s = s.replace(/\s+/g, " ").trim();
  return s.replace(/\x00STR(\d+)\x00/g, (_m, idx) => literals[Number(idx)]);
}
function lintSql(rawSql) {
  const src = String(rawSql || "").replace(/--[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
  const stmts = src.split(";").map((x) => x.trim()).filter(Boolean);
  const findings = [];
  stmts.forEach((stmt, idx) => {
    const n = idx + 1;
    if (/\b(?:DROP\s+(?:TABLE|DATABASE|SCHEMA)|TRUNCATE\s+TABLE)\b/i.test(stmt)) {
      findings.push({ stmt: n, severity: "high", rule: "destructive_ddl", message: "Destructive DDL (DROP / TRUNCATE) detected." });
    }
    if (/^\s*DELETE\s+FROM\b/i.test(stmt) && !/\bWHERE\b/i.test(stmt)) {
      findings.push({ stmt: n, severity: "high", rule: "delete_without_where", message: "DELETE without WHERE clause affects all rows!" });
    }
    if (/^\s*UPDATE\b/i.test(stmt) && !/\bWHERE\b/i.test(stmt)) {
      findings.push({ stmt: n, severity: "high", rule: "update_without_where", message: "UPDATE without WHERE clause affects all rows!" });
    }
    if (/\bSELECT\s+\*/i.test(stmt)) {
      findings.push({ stmt: n, severity: "medium", rule: "select_star", message: "Avoid SELECT *; explicitly list needed columns." });
    }
    if (/\bLIKE\s+'%[^']+'/i.test(stmt)) {
      findings.push({ stmt: n, severity: "low", rule: "leading_wildcard_like", message: 'Leading wildcard LIKE "%..." prevents B-tree index usage.' });
    }
  });
  const high = findings.filter((f) => f.severity === "high").length;
  return {
    statementCount: stmts.length,
    safeForReadOnly: high === 0 && !stmts.some((x) => /^\s*(?:INSERT|UPDATE|DELETE|ALTER|DROP|TRUNCATE|CREATE)\b/i.test(x)),
    highRiskCount: high,
    findings
  };
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-sql-formatter-lab";
var TAB_KIND = "sql-formatter-lab";
var inject = ["slots"];
var SAMPLE_SQL = `select u.id, u.email, count(o.id) as orders from users u left join orders o on o.user_id = u.id where u.active = true and o.total > 50 group by u.id, u.email order by orders desc limit 20;`;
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
function SqlIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ellipse", { cx: "12", cy: "5", rx: "9", ry: "3" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" })
  ] });
}
function SqlFmtPanel({ onClose }) {
  const [sql, setSql] = (0, import_react.useState)(SAMPLE_SQL);
  const [mode, setMode] = (0, import_react.useState)("format");
  const [uppercase, setUppercase] = (0, import_react.useState)(true);
  const [notice, setNotice] = (0, import_react.useState)("");
  const out = (0, import_react.useMemo)(() => mode === "format" ? formatSql(sql, { uppercase }) : minifySql(sql), [sql, mode, uppercase]);
  const lint = (0, import_react.useMemo)(() => lintSql(sql), [sql]);
  const copyOut = async () => {
    try {
      await navigator.clipboard.writeText(out);
      setNotice("Copied SQL output.");
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "sqlf-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "sqlf-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "SQL Formatter & Linter" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "sqlf-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "sqlf-primary", onClick: copyOut, children: "Copy" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "sqlf-row", style: { marginBottom: 6 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", "aria-pressed": mode === "format", onClick: () => setMode("format"), children: "Pretty" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", "aria-pressed": mode === "minify", onClick: () => setMode("minify"), children: "Minify" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { style: { fontSize: 11, color: "#9eb0cf" }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked: uppercase, onChange: (e) => setUppercase(e.target.checked) }),
        " UPPER keywords"
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 5, value: sql, onChange: (e) => setSql(e.target.value), spellCheck: false }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: `sqlf-lint ${lint.highRiskCount ? "bad" : "ok"}`, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: lint.highRiskCount ? `HIGH RISK (${lint.highRiskCount})` : lint.findings.length ? `${lint.findings.length} Advisory` : "SAFE" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("small", { children: [
        " \xB7 ",
        lint.statementCount,
        " stmt(s) \xB7 readOnly=",
        String(lint.safeForReadOnly)
      ] }),
      lint.findings.map((f, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
        "[",
        f.severity,
        "] ",
        f.message
      ] }, i))
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "sqlf-out", children: out }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "sqlf-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "sqlf-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "sqlf-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SqlFmtPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "sqlf-tbtn", title: "SQL Formatter & Safety Linter", "aria-label": "SQL Formatter", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SqlIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = '.sqlf-panel { padding:12px; color:#e6edf8; font:12px/1.5 system-ui,-apple-system,sans-serif; }\n.sqlf-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }\n.sqlf-row { display:flex; align-items:center; gap:6px; flex-wrap:wrap; }\n.sqlf-panel button { padding:4px 8px; border-radius:6px; border:1px solid #ffffff24; background:#192338; color:#e6edf8; cursor:pointer; font-size:11px; }\n.sqlf-panel button[aria-pressed="true"], .sqlf-primary { background:#2563eb33!important; border-color:#60a5fa88!important; color:#bfdbfe!important; }\n.sqlf-panel textarea { width:100%; background:#0e1524; color:#e6edf8; border:1px solid #ffffff28; border-radius:6px; padding:6px 8px; font:11px/1.45 ui-monospace,Consolas,monospace; box-sizing:border-box; margin-bottom:8px; resize:vertical; }\n.sqlf-lint { padding:7px 9px; border-radius:8px; margin-bottom:8px; font-size:11px; border:1px solid #ffffff1c; }\n.sqlf-lint.ok { background:#122b22; border-color:#34d39955; color:#86efac; }\n.sqlf-lint.bad { background:#35161e; border-color:#f8717166; color:#fecaca; }\n.sqlf-out { background:#0a0f1a; border:1px solid #ffffff1c; border-radius:8px; padding:9px; margin:0; max-height:220px; overflow:auto; white-space:pre-wrap; font:11px/1.5 ui-monospace,Consolas,monospace; }\n.sqlf-notice { margin-top:8px; padding:6px 8px; border-radius:6px; background:#1c2940; color:#93c5fd; font-size:11px; }\n.sqlf-mask { position:fixed; inset:0; z-index:9998; background:#00000070; display:grid; place-items:center; padding:16px; }\n.sqlf-modal { width:min(660px,100%); background:#0f1624; border:1px solid #2b3a59; border-radius:12px; box-shadow:0 16px 48px #000a; }\n.sqlf-tbtn { width:28px; height:28px; display:inline-grid; place-items:center; border:0; border-radius:6px; background:transparent; color:inherit; cursor:pointer; }\n.sqlf-tbtn:hover { background:#ffffff14; }\n';
    document.head.appendChild(style);
    return () => style.remove();
  }, "sql-formatter-lab: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "SQL Lint",
      guide: [{ id: "sql-formatter-lab", order: 40, title: () => "SQL Formatter & Linter", description: () => "Offline SQL pretty-formatter, minifier & destructive query linter", icon: SqlIcon }]
    });
  }, "sql-formatter-lab: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SqlFmtPanel, {})
  )), "sql-formatter-lab: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "sql-formatter-lab-modal", order: 62, inject: () => ({ store }) },
    ModalHost
  )), "sql-formatter-lab: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "sql-formatter-lab-trigger", order: 61, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "sql-formatter-lab: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

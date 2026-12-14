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

// src/index.mjs
var name = "sql-formatter-lab";
var inject = ["webServer"];
function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store"
  });
  res.end(body);
}
async function readJsonBody(req, maxBytes = 256 * 1024) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) {
      const err = new Error("Payload too large");
      err.status = 413;
      throw err;
    }
    chunks.push(chunk);
  }
  if (!size) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
async function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: "prefix",
    path: "/sql-fmt-api",
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, "http://127.0.0.1").pathname.slice("/sql-fmt-api".length) || "/";
        if (req.method === "POST" && sub === "/analyze") {
          const body = await readJsonBody(req);
          const sql = String(body.sql || "");
          sendJson(res, 200, {
            ok: true,
            formatted: formatSql(sql, { uppercase: body.uppercase !== false }),
            minified: minifySql(sql),
            lint: lintSql(sql)
          });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "sql-formatter-lab: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "sql-fmt",
      description: "Format a SQL query cleanly offline (zero tokens)",
      input: "<sql>",
      handler: async (inv) => {
        const sql = String(inv?.rawInput ?? "").trim();
        if (!sql) return { kind: "error", text: "Usage: /sql-fmt select id, name from users where active = 1" };
        return { kind: "success", text: formatSql(sql) };
      }
    }), "sql-formatter-lab: /sql-fmt");
    cmdCtx.effect(() => commands.register({
      name: "sql-lint",
      description: "Audit a SQL query for destructive DDL or missing WHERE clauses (zero tokens)",
      input: "<sql>",
      handler: async (inv) => {
        const sql = String(inv?.rawInput ?? "").trim();
        if (!sql) return { kind: "error", text: "Usage: /sql-lint <sql>" };
        const r = lintSql(sql);
        if (!r.findings.length) {
          return { kind: "success", text: `SQL Lint CLEAN (${r.statementCount} stmt(s) \xB7 readOnly=${r.safeForReadOnly}).` };
        }
        const rows = r.findings.map((f) => `\u2022 [${f.severity.toUpperCase()}] stmt#${f.stmt} ${f.rule}: ${f.message}`);
        return { kind: r.highRiskCount > 0 ? "error" : "success", text: rows.join("\n") };
      }
    }), "sql-formatter-lab: /sql-lint");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

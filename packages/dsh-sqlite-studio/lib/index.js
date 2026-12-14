// src/sqlite-core.mjs
import { existsSync } from "node:fs";
import { extname, resolve } from "node:path";
var ALLOWED_EXTS = /* @__PURE__ */ new Set([".db", ".sqlite", ".sqlite3", ".db3", ".s3db"]);
var READONLY_PREFIX_RE = /^(?:select|with|pragma|explain)\b/i;
var MUTATING_RE = /\b(?:insert|update|delete|drop|alter|create|replace|attach|detach|vacuum|reindex|begin|commit|rollback)\b/i;
function validateDbPath(rawPath) {
  const clean = String(rawPath || "").trim();
  if (!clean || clean.includes("\0")) throw new Error("Database path is required");
  const abs = resolve(clean);
  if (!ALLOWED_EXTS.has(extname(abs).toLowerCase())) {
    throw new Error("Only SQLite files (.db, .sqlite, .sqlite3, .db3, .s3db) are permitted");
  }
  if (!existsSync(abs)) throw new Error(`Database file not found: ${abs}`);
  return abs;
}
function validateReadOnlySql(rawSql) {
  const sql = String(rawSql || "").trim().replace(/;+\s*$/, "");
  if (!sql) throw new Error("SQL query is required");
  if (sql.includes(";")) throw new Error("Only a single read-only SQL statement is allowed");
  if (!READONLY_PREFIX_RE.test(sql)) {
    throw new Error("Read-only mode: query must start with SELECT, WITH, PRAGMA, or EXPLAIN");
  }
  const stripped = sql.replace(/'(?:''|[^'])*'/g, "''");
  if (MUTATING_RE.test(stripped)) {
    throw new Error("Read-only mode: mutating SQL keywords are blocked");
  }
  return sql;
}
function normalizeValue(v) {
  if (v === null || v === void 0) return null;
  if (typeof v === "bigint") return Number(v);
  if (v instanceof Uint8Array || Buffer.isBuffer(v)) return `<BLOB ${v.byteLength}B>`;
  return v;
}
async function inspectSchema(rawPath) {
  const dbPath = validateDbPath(rawPath);
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    const objects = db.prepare(`
      SELECT type, name, tbl_name, sql
      FROM sqlite_master
      WHERE name NOT LIKE 'sqlite_%'
      ORDER BY type, name
    `).all();
    const tables = [];
    for (const obj of objects.filter((o) => o.type === "table" || o.type === "view")) {
      const safeIdent = `"${String(obj.name).replaceAll('"', '""')}"`;
      let rowCount = null;
      let columns = [];
      try {
        const cnt = db.prepare(`SELECT COUNT(*) AS n FROM ${safeIdent}`).get();
        rowCount = Number(cnt?.n ?? 0);
      } catch {
      }
      try {
        columns = db.prepare(`PRAGMA table_info(${safeIdent})`).all().map((c) => ({
          name: String(c.name),
          type: String(c.type || ""),
          notnull: Boolean(c.notnull),
          pk: Boolean(c.pk)
        }));
      } catch {
      }
      tables.push({ type: obj.type, name: obj.name, rowCount, columns, sql: obj.sql || "" });
    }
    const indexes = objects.filter((o) => o.type === "index").map((o) => ({ name: o.name, table: o.tbl_name, sql: o.sql || "" }));
    return { ok: true, dbPath, tableCount: tables.length, indexCount: indexes.length, tables, indexes };
  } finally {
    db.close();
  }
}
async function runReadOnlyQuery(rawPath, rawSql, { limit = 200 } = {}) {
  const dbPath = validateDbPath(rawPath);
  const sql = validateReadOnlySql(rawSql);
  const cap = Math.max(1, Math.min(500, Number(limit) || 200));
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    const t0 = performance.now();
    const rowsRaw = db.prepare(sql).all();
    const latencyMs = Number((performance.now() - t0).toFixed(2));
    const truncated = rowsRaw.length > cap;
    const sliced = rowsRaw.slice(0, cap);
    const columns = sliced.length ? Object.keys(sliced[0]) : [];
    const rows = sliced.map((r) => {
      const out = {};
      for (const k of columns) out[k] = normalizeValue(r[k]);
      return out;
    });
    return { ok: true, dbPath, sql, latencyMs, totalReturned: rowsRaw.length, truncated, columns, rows };
  } finally {
    db.close();
  }
}
function rowsToMarkdown(columns, rows, maxRows = 30) {
  if (!columns.length) return "*(0 rows returned)*";
  const esc = (v) => String(v ?? "NULL").replaceAll("|", "\\|").replace(/\r?\n/g, " ").slice(0, 80);
  const lines = [
    `| ${columns.map(esc).join(" | ")} |`,
    `| ${columns.map(() => "---").join(" | ")} |`,
    ...rows.slice(0, maxRows).map((r) => `| ${columns.map((c) => esc(r[c])).join(" | ")} |`)
  ];
  if (rows.length > maxRows) lines.push(`
*... (${rows.length - maxRows} more rows truncated)*`);
  return lines.join("\n");
}

// src/index.mjs
var name = "sqlite-studio";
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
async function readJsonBody(req, maxBytes = 128 * 1024) {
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
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    const err = new Error("Invalid JSON");
    err.status = 400;
    throw err;
  }
}
async function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: "prefix",
    path: "/sqlite-studio-api",
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, "http://127.0.0.1");
        const sub = url.pathname.slice("/sqlite-studio-api".length) || "/";
        if (req.method === "GET" && sub === "/schema") {
          const db = url.searchParams.get("db") || process.env.DSH_SQLITE_DEFAULT_DB || "";
          sendJson(res, 200, await inspectSchema(db));
          return;
        }
        if (req.method === "POST" && sub === "/query") {
          const body = await readJsonBody(req);
          const db = body.db || process.env.DSH_SQLITE_DEFAULT_DB || "";
          const result = await runReadOnlyQuery(db, body.sql, { limit: body.limit });
          sendJson(res, 200, { ...result, markdown: rowsToMarkdown(result.columns, result.rows) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "sqlite-studio: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "sqlite-schema",
      description: "Inspect tables, row counts, and columns of a local SQLite DB (zero tokens)",
      input: "<db-path>",
      handler: async (inv) => {
        const db = String(inv?.rawInput ?? "").trim() || process.env.DSH_SQLITE_DEFAULT_DB || "";
        if (!db) return { kind: "error", text: "Usage: /sqlite-schema <path/to/file.db>" };
        try {
          const res = await inspectSchema(db);
          const lines = res.tables.map((t) => `\u2022 ${t.name} (${t.type}, ${t.rowCount ?? "?"} rows): ${t.columns.map((c) => c.name).join(", ")}`);
          return { kind: "success", text: `SQLite Schema (${res.tableCount} tables, ${res.indexCount} indexes):
${lines.join("\n") || "(empty)"}` };
        } catch (err) {
          return { kind: "error", text: `SQLite schema error: ${err.message}` };
        }
      }
    }), "sqlite-studio: /sqlite-schema");
    cmdCtx.effect(() => commands.register({
      name: "sql",
      description: "Run a read-only SQL query: /sql <db-path> :: <SELECT ...>",
      input: "<db-path> :: <SELECT ...>",
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? "").trim();
        const m = /^(.+?)\s*::\s*([\s\S]+)$/.exec(raw);
        if (!m) return { kind: "error", text: "Usage: /sql <path/to/file.db> :: SELECT * FROM table LIMIT 10" };
        try {
          const res = await runReadOnlyQuery(m[1].trim(), m[2].trim(), { limit: 30 });
          return {
            kind: "success",
            text: `Returned ${res.totalReturned} row(s) in ${res.latencyMs}ms:
${rowsToMarkdown(res.columns, res.rows, 20)}`
          };
        } catch (err) {
          return { kind: "error", text: `SQL query error: ${err.message}` };
        }
      }
    }), "sqlite-studio: /sql");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

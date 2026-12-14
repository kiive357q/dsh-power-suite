/**
 * Safe read-only SQLite inspector & query engine built on Node 22 native node:sqlite.
 */

import { existsSync } from 'node:fs';
import { extname, resolve } from 'node:path';

const ALLOWED_EXTS = new Set(['.db', '.sqlite', '.sqlite3', '.db3', '.s3db']);
const READONLY_PREFIX_RE = /^(?:select|with|pragma|explain)\b/i;
const MUTATING_RE = /\b(?:insert|update|delete|drop|alter|create|replace|attach|detach|vacuum|reindex|begin|commit|rollback)\b/i;

export function validateDbPath(rawPath) {
  const clean = String(rawPath || '').trim();
  if (!clean || clean.includes('\0')) throw new Error('Database path is required');
  const abs = resolve(clean);
  if (!ALLOWED_EXTS.has(extname(abs).toLowerCase())) {
    throw new Error('Only SQLite files (.db, .sqlite, .sqlite3, .db3, .s3db) are permitted');
  }
  if (!existsSync(abs)) throw new Error(`Database file not found: ${abs}`);
  return abs;
}

export function validateReadOnlySql(rawSql) {
  const sql = String(rawSql || '').trim().replace(/;+\s*$/, '');
  if (!sql) throw new Error('SQL query is required');
  if (sql.includes(';')) throw new Error('Only a single read-only SQL statement is allowed');
  if (!READONLY_PREFIX_RE.test(sql)) {
    throw new Error('Read-only mode: query must start with SELECT, WITH, PRAGMA, or EXPLAIN');
  }
  // Strip single-quoted string literals before checking mutating keywords
  const stripped = sql.replace(/'(?:''|[^'])*'/g, "''");
  if (MUTATING_RE.test(stripped)) {
    throw new Error('Read-only mode: mutating SQL keywords are blocked');
  }
  return sql;
}

function normalizeValue(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'bigint') return Number(v);
  if (v instanceof Uint8Array || Buffer.isBuffer(v)) return `<BLOB ${v.byteLength}B>`;
  return v;
}

export async function inspectSchema(rawPath) {
  const dbPath = validateDbPath(rawPath);
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    const objects = db.prepare(`
      SELECT type, name, tbl_name, sql
      FROM sqlite_master
      WHERE name NOT LIKE 'sqlite_%'
      ORDER BY type, name
    `).all();

    const tables = [];
    for (const obj of objects.filter((o) => o.type === 'table' || o.type === 'view')) {
      const safeIdent = `"${String(obj.name).replaceAll('"', '""')}"`;
      let rowCount = null;
      let columns = [];
      try {
        const cnt = db.prepare(`SELECT COUNT(*) AS n FROM ${safeIdent}`).get();
        rowCount = Number(cnt?.n ?? 0);
      } catch {}
      try {
        columns = db.prepare(`PRAGMA table_info(${safeIdent})`).all().map((c) => ({
          name: String(c.name),
          type: String(c.type || ''),
          notnull: Boolean(c.notnull),
          pk: Boolean(c.pk),
        }));
      } catch {}
      tables.push({ type: obj.type, name: obj.name, rowCount, columns, sql: obj.sql || '' });
    }

    const indexes = objects.filter((o) => o.type === 'index').map((o) => ({ name: o.name, table: o.tbl_name, sql: o.sql || '' }));
    return { ok: true, dbPath, tableCount: tables.length, indexCount: indexes.length, tables, indexes };
  } finally {
    db.close();
  }
}

export async function runReadOnlyQuery(rawPath, rawSql, { limit = 200 } = {}) {
  const dbPath = validateDbPath(rawPath);
  const sql = validateReadOnlySql(rawSql);
  const cap = Math.max(1, Math.min(500, Number(limit) || 200));
  const { DatabaseSync } = await import('node:sqlite');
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

export function rowsToMarkdown(columns, rows, maxRows = 30) {
  if (!columns.length) return '*(0 rows returned)*';
  const esc = (v) => String(v ?? 'NULL').replaceAll('|', '\\|').replace(/\r?\n/g, ' ').slice(0, 80);
  const lines = [
    `| ${columns.map(esc).join(' | ')} |`,
    `| ${columns.map(() => '---').join(' | ')} |`,
    ...rows.slice(0, maxRows).map((r) => `| ${columns.map((c) => esc(r[c])).join(' | ')} |`),
  ];
  if (rows.length > maxRows) lines.push(`\n*... (${rows.length - maxRows} more rows truncated)*`);
  return lines.join('\n');
}

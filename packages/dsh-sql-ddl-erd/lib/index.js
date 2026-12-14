// src/index.mjs
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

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
      const name2 = unquoteIdent(cm[1]);
      const sqlType = cm[2].replace(/\s+/g, "");
      const rest = cm[3] || "";
      const pk = /\bPRIMARY\s+KEY\b/i.test(rest);
      const notNull = pk || /\bNOT\s+NULL\b/i.test(rest);
      const unique = /\bUNIQUE\b/i.test(rest);
      let fk = null;
      const refMatch = /\bREFERENCES\s+([A-Za-z0-9_."`\[\]]+)\s*(?:\(([^)]+)\))?/i.exec(rest);
      if (refMatch) {
        fk = { table: unquoteIdent(refMatch[1]), column: unquoteIdent(refMatch[2] || "id") };
        relations.push({ fromTable: tableName, fromCol: name2, toTable: fk.table, toCol: fk.column });
      }
      const colObj = { name: name2, type: sqlType, pk, notNull, unique, fk };
      cols.push(colObj);
      colMap.set(name2, colObj);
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
function toPascal(name2) {
  return String(name2).split(/[^A-Za-z0-9]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join("");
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

// src/index.mjs
var name = "sql-ddl-erd";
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
async function readJsonBody(req, maxBytes = 512 * 1024) {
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
    path: "/ddl-erd-api",
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, "http://127.0.0.1").pathname.slice("/ddl-erd-api".length) || "/";
        if (req.method === "POST" && sub === "/parse") {
          const body = await readJsonBody(req);
          const parsed = parseSqlDdl(body.sql ?? "");
          sendJson(res, 200, {
            ok: true,
            parsed,
            mermaid: ddlToMermaidErd(parsed),
            typescript: ddlToTypeScript(parsed)
          });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "sql-ddl-erd: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "ddl-erd",
      description: "Generate a Mermaid erDiagram & TypeScript DTOs from a local SQL schema file offline (zero tokens)",
      input: "<schema.sql>",
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? "").trim();
        if (!file) return { kind: "error", text: "Usage: /ddl-erd <schema.sql>" };
        try {
          const sql = await readFile(resolve(file), "utf8");
          const p = parseSqlDdl(sql);
          if (!p.tables.length) return { kind: "error", text: "No CREATE TABLE statements found." };
          return {
            kind: "success",
            text: `Parsed ${p.tables.length} table(s), ${p.relations.length} relation(s):

\`\`\`mermaid
${ddlToMermaidErd(p)}
\`\`\``
          };
        } catch (err) {
          return { kind: "error", text: `DDL parse error: ${err.message}` };
        }
      }
    }), "sql-ddl-erd: /ddl-erd");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

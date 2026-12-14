// src/index.mjs
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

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
  return headers.map((name2, colIdx) => {
    const vals = rows.map((r) => String(r[colIdx] ?? "").trim());
    const nonEmpty = vals.filter(Boolean);
    const nums = nonEmpty.map(Number).filter((n) => Number.isFinite(n));
    const isNumeric = nonEmpty.length > 0 && nums.length === nonEmpty.length;
    if (isNumeric) {
      const sum = nums.reduce((a, b) => a + b, 0);
      return {
        name: name2,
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
      name: name2,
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

// src/index.mjs
var name = "csv-table-lab";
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
async function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: "prefix",
    path: "/csv-lab-api",
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, "http://127.0.0.1");
        const sub = url.pathname.slice("/csv-lab-api".length) || "/";
        if (req.method === "GET" && sub === "/read") {
          const file = url.searchParams.get("file") || "";
          if (!file.trim()) {
            sendJson(res, 400, { ok: false, error: "file parameter required" });
            return;
          }
          const abs = resolve(file);
          const content = await readFile(abs, "utf8");
          if (content.length > 1024 * 1024) {
            sendJson(res, 413, { ok: false, error: "CSV exceeds 1MB preview limit" });
            return;
          }
          const parsed = parseCsv(content);
          sendJson(res, 200, {
            ok: true,
            file: abs,
            raw: content,
            rowCount: parsed.rows.length,
            headers: parsed.headers,
            profile: profileColumns(parsed)
          });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "csv-table-lab: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "csv-md",
      description: "Convert a local CSV/TSV file (first 30 rows) into a Markdown table (zero tokens)",
      input: "<file.csv>",
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? "").trim();
        if (!file) return { kind: "error", text: "Usage: /csv-md <path-to-csv>" };
        try {
          const parsed = parseCsv(await readFile(resolve(file), "utf8"));
          return { kind: "success", text: csvToMarkdown(parsed, 30) };
        } catch (err) {
          return { kind: "error", text: `CSV error: ${err.message}` };
        }
      }
    }), "csv-table-lab: /csv-md");
    cmdCtx.effect(() => commands.register({
      name: "csv-stats",
      description: "Compute column types, nulls, min/max/mean/sum of a local CSV/TSV file (zero tokens)",
      input: "<file.csv>",
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? "").trim();
        if (!file) return { kind: "error", text: "Usage: /csv-stats <path-to-csv>" };
        try {
          const parsed = parseCsv(await readFile(resolve(file), "utf8"));
          const prof = profileColumns(parsed);
          const rows = prof.map(
            (c) => c.type === "number" ? `\u2022 ${c.name} [num]: n=${c.count} min=${c.min} max=${c.max} mean=${c.mean} sum=${c.sum}` : `\u2022 ${c.name} [str]: n=${c.count} unique=${c.unique} nulls=${c.nulls}`
          );
          return { kind: "success", text: `CSV Profile (${parsed.rows.length} rows, ${parsed.headers.length} cols):
${rows.join("\n")}` };
        } catch (err) {
          return { kind: "error", text: `CSV stats error: ${err.message}` };
        }
      }
    }), "csv-table-lab: /csv-stats");
  });
}
export {
  apply,
  csvToJsonObjects,
  inject,
  name
};
//# sourceMappingURL=index.js.map

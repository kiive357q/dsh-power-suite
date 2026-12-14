// src/index.mjs
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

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

// src/index.mjs
var name = "markdown-table-lab";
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
    path: "/md-table-api",
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, "http://127.0.0.1").pathname.slice("/md-table-api".length) || "/";
        if (req.method === "POST" && sub === "/convert") {
          const body = await readJsonBody(req);
          const tbl = parseMarkdownTable(body.markdown ?? "");
          sendJson(res, 200, {
            ok: true,
            formatted: formatMarkdownTable(tbl),
            latex: tableToLatexBooktabs(tbl),
            json: tableToJson(tbl)
          });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "markdown-table-lab: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "md-table-fmt",
      description: "Format & CJK-align a Markdown table from a local file offline (zero tokens)",
      input: "<file.md>",
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? "").trim();
        if (!file) return { kind: "error", text: "Usage: /md-table-fmt <file.md>" };
        try {
          const raw = await readFile(resolve(file), "utf8");
          const tbl = parseMarkdownTable(raw);
          return { kind: "success", text: formatMarkdownTable(tbl) };
        } catch (err) {
          return { kind: "error", text: `Markdown table error: ${err.message}` };
        }
      }
    }), "markdown-table-lab: /md-table-fmt");
    cmdCtx.effect(() => commands.register({
      name: "md-table-latex",
      description: "Convert a local Markdown table into an academic LaTeX booktabs tabular environment (zero tokens)",
      input: "<file.md>",
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? "").trim();
        if (!file) return { kind: "error", text: "Usage: /md-table-latex <file.md>" };
        try {
          const raw = await readFile(resolve(file), "utf8");
          const tbl = parseMarkdownTable(raw);
          return { kind: "success", text: tableToLatexBooktabs(tbl) };
        } catch (err) {
          return { kind: "error", text: `LaTeX convert error: ${err.message}` };
        }
      }
    }), "markdown-table-lab: /md-table-latex");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

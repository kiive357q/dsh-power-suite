// src/index.mjs
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

// src/bib-core.mjs
function stripBraces(val) {
  let s = String(val || "").trim();
  if (s.startsWith("{") && s.endsWith("}") || s.startsWith('"') && s.endsWith('"')) {
    s = s.slice(1, -1).trim();
  }
  return s.replace(/[{}]/g, "").replace(/\s+/g, " ");
}
function parseBibtex(rawText) {
  const src = String(rawText || "");
  const entries = [];
  let i = 0;
  while (i < src.length) {
    const at = src.indexOf("@", i);
    if (at < 0) break;
    const hdr = /^@([a-zA-Z]+)\s*[{(]\s*([^,\s]+)\s*,/.exec(src.slice(at));
    if (!hdr) {
      i = at + 1;
      continue;
    }
    const type = hdr[1].toLowerCase();
    const key = hdr[2].trim();
    const openIdx = src.indexOf("{", at) >= 0 && (src.indexOf("(", at) < 0 || src.indexOf("{", at) < src.indexOf("(", at)) ? src.indexOf("{", at) : src.indexOf("(", at);
    const openCh = src[openIdx];
    const closeCh = openCh === "{" ? "}" : ")";
    let depth = 0;
    let end = openIdx;
    for (; end < src.length; end += 1) {
      if (src[end] === openCh) depth += 1;
      else if (src[end] === closeCh) {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    const bodyStart = at + hdr[0].length;
    const body = src.slice(bodyStart, end);
    const fields = parseFields(body);
    entries.push({ type, key, fields });
    i = end + 1;
  }
  return entries;
}
function parseFields(body) {
  const fields = {};
  let i = 0;
  while (i < body.length) {
    while (i < body.length && /[\s,]/.test(body[i])) i += 1;
    if (i >= body.length) break;
    const km = /^([a-zA-Z0-9_-]+)\s*=\s*/.exec(body.slice(i));
    if (!km) {
      const nextComma = body.indexOf(",", i);
      if (nextComma < 0) break;
      i = nextComma + 1;
      continue;
    }
    const name2 = km[1].toLowerCase();
    i += km[0].length;
    let val = "";
    if (body[i] === "{") {
      let depth = 0;
      const start = i;
      while (i < body.length) {
        if (body[i] === "{") depth += 1;
        else if (body[i] === "}") {
          depth -= 1;
          if (depth === 0) {
            i += 1;
            break;
          }
        }
        i += 1;
      }
      val = body.slice(start, i);
    } else if (body[i] === '"') {
      const start = i;
      i += 1;
      while (i < body.length && !(body[i] === '"' && body[i - 1] !== "\\")) i += 1;
      i += 1;
      val = body.slice(start, i);
    } else {
      const start = i;
      while (i < body.length && body[i] !== "," && body[i] !== "\n") i += 1;
      val = body.slice(start, i);
    }
    fields[name2] = stripBraces(val);
  }
  return fields;
}
function lintBibtex(entries) {
  const seen = /* @__PURE__ */ new Set();
  const duplicateKeys = [];
  const warnings = [];
  for (const e of entries) {
    if (seen.has(e.key)) duplicateKeys.push(e.key);
    seen.add(e.key);
    for (const req of ["author", "title", "year"]) {
      if (!e.fields[req]) warnings.push(`${e.key}: missing required field "${req}"`);
    }
    if (e.fields.year && !/^\d{4}$/.test(e.fields.year)) {
      warnings.push(`${e.key}: non-standard year "${e.fields.year}"`);
    }
    if (!e.fields.doi && !e.fields.url) {
      warnings.push(`${e.key}: missing DOI or URL (recommended for traceability)`);
    }
  }
  return { count: entries.length, duplicateKeys: [...new Set(duplicateKeys)], warnings };
}
function formatCitation(entry, style = "apa", index = 1) {
  const f = entry.fields || {};
  const authors = (f.author || "Unknown Author").split(/\s+and\s+/i).map((a) => a.trim()).filter(Boolean);
  const authorStr = authors.length > 3 ? `${authors.slice(0, 3).join(", ")}, et al.` : authors.join(", ");
  const year = f.year || "n.d.";
  const title = f.title || "Untitled";
  const venue = f.journal || f.booktitle || f.publisher || "";
  const doi = f.doi ? ` https://doi.org/${f.doi.replace(/^https?:\/\/doi\.org\//i, "")}` : "";
  const st = String(style || "apa").toLowerCase();
  if (st === "ieee") {
    return `[${index}] ${authorStr}, "${title}," ${venue ? `${venue}, ` : ""}${year}.${doi}`.trim();
  }
  if (st === "gbt") {
    const mark = entry.type === "article" ? "[J]" : entry.type === "inproceedings" ? "[C]" : "[M]";
    return `[${index}] ${authorStr}. ${title}${mark}. ${venue ? `${venue}, ` : ""}${year}.${doi}`.trim();
  }
  return `${authorStr} (${year}). ${title}.${venue ? ` ${venue}.` : ""}${doi}`.trim();
}

// src/index.mjs
var name = "bibtex-cite-lab";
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
    path: "/bib-lab-api",
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, "http://127.0.0.1");
        const sub = url.pathname.slice("/bib-lab-api".length) || "/";
        if (req.method === "GET" && sub === "/read") {
          const file = url.searchParams.get("file") || "";
          if (!file.trim()) {
            sendJson(res, 400, { ok: false, error: "file parameter required" });
            return;
          }
          const raw = await readFile(resolve(file), "utf8");
          const entries = parseBibtex(raw);
          sendJson(res, 200, { ok: true, raw, entries, lint: lintBibtex(entries) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "bibtex-cite-lab: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "bib-check",
      description: "Lint a local .bib file for duplicate keys & missing required fields (zero tokens)",
      input: "<file.bib>",
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? "").trim();
        if (!file) return { kind: "error", text: "Usage: /bib-check <path-to-file.bib>" };
        try {
          const entries = parseBibtex(await readFile(resolve(file), "utf8"));
          const lint = lintBibtex(entries);
          const lines = [
            `BibTeX Audit: ${lint.count} entry(s) \xB7 ${lint.duplicateKeys.length} duplicate key(s) \xB7 ${lint.warnings.length} warning(s)`,
            ...lint.duplicateKeys.map((k) => `\u2022 [DUP] ${k}`),
            ...lint.warnings.slice(0, 20).map((w) => `\u2022 [WARN] ${w}`)
          ];
          return { kind: lint.duplicateKeys.length ? "error" : "success", text: lines.join("\n") };
        } catch (err) {
          return { kind: "error", text: `BibTeX read error: ${err.message}` };
        }
      }
    }), "bibtex-cite-lab: /bib-check");
    cmdCtx.effect(() => commands.register({
      name: "bib-cite",
      description: "Format citations from a .bib file: /bib-cite <file.bib> [apa|ieee|gbt] (zero tokens)",
      input: "<file.bib> [apa|ieee|gbt]",
      handler: async (inv) => {
        const [file, style = "apa"] = String(inv?.rawInput ?? "").trim().split(/\s+/).filter(Boolean);
        if (!file) return { kind: "error", text: "Usage: /bib-cite <file.bib> [apa|ieee|gbt]" };
        try {
          const entries = parseBibtex(await readFile(resolve(file), "utf8"));
          if (!entries.length) return { kind: "success", text: "No BibTeX entries found." };
          const text = entries.slice(0, 30).map((e, i) => formatCitation(e, style, i + 1)).join("\n");
          return { kind: "success", text };
        } catch (err) {
          return { kind: "error", text: `BibTeX format error: ${err.message}` };
        }
      }
    }), "bibtex-cite-lab: /bib-cite");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

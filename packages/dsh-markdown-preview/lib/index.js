// src/index.mjs
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

// src/md-core.mjs
function escapeHtml(str) {
  return String(str ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}
function slugifyHeading(text) {
  return String(text || "").toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, "").trim().replace(/\s+/g, "-").slice(0, 64) || "section";
}
function renderInline(raw) {
  let s = escapeHtml(raw);
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (_m, inner) => {
    const idx = codes.push(`<code>${inner}</code>`) - 1;
    return `\0CODE${idx}\0`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  s = s.replace(/~~([^~]+)~~/g, "<del>$1</del>");
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  s = s.replace(/\x00CODE(\d+)\x00/g, (_m, i) => codes[Number(i)]);
  return s;
}
function extractToc(markdown) {
  const headings = [];
  let inFence = false;
  for (const line of String(markdown || "").split(/\r?\n/)) {
    if (/^```/.test(line.trim())) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = /^(#{1,6})\s+(.+?)\s*#*$/.exec(line);
    if (m) {
      headings.push({
        level: m[1].length,
        text: m[2].trim(),
        slug: slugifyHeading(m[2])
      });
    }
  }
  return headings;
}
function computeDocStats(markdown) {
  const text = String(markdown || "");
  const cjk = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  const words = (text.replace(/[\u4e00-\u9fff]/g, " ").match(/[A-Za-z0-9_'-]+/g) || []).length;
  const totalUnits = cjk + words;
  const readingMinutes = Math.max(1, Math.ceil(totalUnits / 240));
  const lines = text ? text.split(/\r?\n/).length : 0;
  const headings = extractToc(text).length;
  return { chars: text.length, lines, words, cjk, headings, readingMinutes };
}
function renderMarkdownHtml(markdown) {
  const lines = String(markdown || "").split(/\r?\n/);
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const fence = /^```([A-Za-z0-9_+-]*)/.exec(line.trim());
    if (fence) {
      const lang = escapeHtml(fence[1] || "");
      const buf = [];
      i += 1;
      while (i < lines.length && !/^```/.test(lines[i].trim())) {
        buf.push(escapeHtml(lines[i]));
        i += 1;
      }
      i += 1;
      out.push(`<pre><code class="lang-${lang}">${buf.join("\n")}</code></pre>`);
      continue;
    }
    const hm = /^(#{1,6})\s+(.+?)\s*#*$/.exec(line);
    if (hm) {
      const lv = hm[1].length;
      const slug = slugifyHeading(hm[2]);
      out.push(`<h${lv} id="${escapeHtml(slug)}">${renderInline(hm[2])}</h${lv}>`);
      i += 1;
      continue;
    }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line.trim())) {
      out.push("<hr />");
      i += 1;
      continue;
    }
    if (line.startsWith(">")) {
      const q = [];
      while (i < lines.length && lines[i].startsWith(">")) {
        q.push(renderInline(lines[i].replace(/^>\s?/, "")));
        i += 1;
      }
      out.push(`<blockquote>${q.join("<br />")}</blockquote>`);
      continue;
    }
    if (/^\s*[-*+]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(`<li>${renderInline(lines[i].replace(/^\s*[-*+]\s+/, ""))}</li>`);
        i += 1;
      }
      out.push(`<ul>${items.join("")}</ul>`);
      continue;
    }
    if (line.includes("|") && i + 1 < lines.length && /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])) {
      const splitRow = (r) => r.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      const headers = splitRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) {
        rows.push(splitRow(lines[i]));
        i += 1;
      }
      out.push(
        `<table><thead><tr>${headers.map((h) => `<th>${renderInline(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${renderInline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`
      );
      continue;
    }
    if (!line.trim()) {
      i += 1;
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|```|>|\s*[-*+]\s)/.test(lines[i])) {
      para.push(renderInline(lines[i]));
      i += 1;
    }
    out.push(`<p>${para.join(" ")}</p>`);
  }
  return out.join("\n");
}
function buildStandaloneHtml(markdown, { title = "Markdown Document", theme = "dark" } = {}) {
  const body = renderMarkdownHtml(markdown);
  const bg = theme === "light" ? "#ffffff" : "#0b101b";
  const fg = theme === "light" ? "#1e293b" : "#e6edf8";
  const codeBg = theme === "light" ? "#f1f5f9" : "#131d31";
  return `<!doctype html><html><head><meta charset="utf-8"/><title>${escapeHtml(title)}</title><style>body{max-width:820px;margin:32px auto;padding:0 20px;font:15px/1.65 system-ui,sans-serif;background:${bg};color:${fg};}pre{background:${codeBg};padding:12px;border-radius:8px;overflow:auto;}code{background:${codeBg};padding:2px 5px;border-radius:4px;}table{border-collapse:collapse;width:100%;}th,td{border:1px solid #64748b55;padding:6px 10px;text-align:left;}blockquote{border-left:3px solid #60a5fa;margin:8px 0;padding-left:12px;opacity:.85;}</style></head><body>${body}</body></html>`;
}

// src/index.mjs
var name = "markdown-preview";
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
    path: "/md-preview-api",
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, "http://127.0.0.1");
        const sub = url.pathname.slice("/md-preview-api".length) || "/";
        if (req.method === "GET" && sub === "/read") {
          const file = url.searchParams.get("file") || "";
          if (!file.trim()) {
            sendJson(res, 400, { ok: false, error: "file parameter required" });
            return;
          }
          const abs = resolve(file);
          const content = await readFile(abs, "utf8");
          if (content.length > 512 * 1024) {
            sendJson(res, 413, { ok: false, error: "File exceeds 512KB preview limit" });
            return;
          }
          sendJson(res, 200, {
            ok: true,
            file: abs,
            markdown: content,
            toc: extractToc(content),
            stats: computeDocStats(content),
            html: renderMarkdownHtml(content)
          });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "markdown-preview: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "md-toc",
      description: "Extract Table of Contents outline from a local Markdown file (zero tokens)",
      input: "<file.md>",
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? "").trim();
        if (!file) return { kind: "error", text: "Usage: /md-toc <path-to-markdown-file>" };
        try {
          const text = await readFile(resolve(file), "utf8");
          const toc = extractToc(text);
          if (!toc.length) return { kind: "success", text: "No headings found." };
          const rows = toc.map((h) => `${"  ".repeat(h.level - 1)}- ${h.text} (#${h.slug})`);
          return { kind: "success", text: `TOC (${toc.length} headings):
${rows.join("\n")}` };
        } catch (err) {
          return { kind: "error", text: `Read error: ${err.message}` };
        }
      }
    }), "markdown-preview: /md-toc");
    cmdCtx.effect(() => commands.register({
      name: "md-stats",
      description: "Show word count, CJK count, headings & reading time of a Markdown file (zero tokens)",
      input: "<file.md>",
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? "").trim();
        if (!file) return { kind: "error", text: "Usage: /md-stats <path-to-markdown-file>" };
        try {
          const text = await readFile(resolve(file), "utf8");
          const s = computeDocStats(text);
          return {
            kind: "success",
            text: `${file}: ${s.lines} lines \xB7 ${s.words} EN words \xB7 ${s.cjk} CJK chars \xB7 ${s.headings} headings \xB7 ~${s.readingMinutes} min read`
          };
        } catch (err) {
          return { kind: "error", text: `Stats error: ${err.message}` };
        }
      }
    }), "markdown-preview: /md-stats");
  });
}
export {
  apply,
  buildStandaloneHtml,
  inject,
  name
};
//# sourceMappingURL=index.js.map

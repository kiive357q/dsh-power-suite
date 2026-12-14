// src/index.mjs
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

// src/xml-core.mjs
var HTML_VOID_TAGS = /* @__PURE__ */ new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr"
]);
function parseAttributes(attrText) {
  const attrs = {};
  const re = /([A-Za-z_:@][A-Za-z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(attrText)) !== null) {
    attrs[m[1]] = m[2] ?? m[3] ?? m[4] ?? true;
  }
  return attrs;
}
function parseXmlTree(rawSource, { htmlMode = false } = {}) {
  const src = String(rawSource ?? "");
  const tokenRe = /(<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<![A-Za-z][^>]*>|<\/?[A-Za-z_][A-Za-z0-9_.:-]*(?:\s+[^<>]*?)?\/?>|[^<]+)/g;
  const errors = [];
  const stack = [];
  const roots = [];
  const tagCounts = {};
  let nodeCount = 0;
  let maxDepth = 0;
  let m;
  while ((m = tokenRe.exec(src)) !== null) {
    const tok = m[0];
    if (tok.startsWith("<!--") || tok.startsWith("<?") || tok.startsWith("<!DOCTYPE") || tok.startsWith("<!doctype")) {
      continue;
    }
    if (tok.startsWith("<![CDATA[")) {
      const text = tok.slice(9, -3);
      if (stack.length && text) {
        const cur = stack[stack.length - 1];
        cur.text = cur.text ? `${cur.text}${text}` : text;
      }
      continue;
    }
    if (tok.startsWith("</")) {
      const closeName = tok.slice(2, -1).trim();
      if (!stack.length) {
        errors.push(`Unexpected closing tag </${closeName}> with empty stack`);
        continue;
      }
      const top = stack[stack.length - 1];
      const matches = htmlMode ? top.tag.toLowerCase() === closeName.toLowerCase() : top.tag === closeName;
      if (!matches) {
        errors.push(`Mismatched closing tag </${closeName}> (expected </${top.tag}>)`);
        const idx = stack.map((n) => htmlMode ? n.tag.toLowerCase() : n.tag).lastIndexOf(htmlMode ? closeName.toLowerCase() : closeName);
        if (idx >= 0) stack.splice(idx);
      } else {
        stack.pop();
      }
      continue;
    }
    if (tok.startsWith("<")) {
      const selfClosing = tok.endsWith("/>");
      const inner = tok.slice(1, selfClosing ? -2 : -1).trim();
      const sp = inner.search(/\s/);
      const tag = sp === -1 ? inner : inner.slice(0, sp);
      const attrPart = sp === -1 ? "" : inner.slice(sp + 1);
      const attrs = parseAttributes(attrPart);
      const node = { tag, attrs, text: "", children: [] };
      nodeCount++;
      tagCounts[tag] = (tagCounts[tag] ?? 0) + 1;
      if (stack.length) {
        stack[stack.length - 1].children.push(node);
      } else {
        roots.push(node);
      }
      const isVoid = htmlMode && HTML_VOID_TAGS.has(tag.toLowerCase());
      if (!selfClosing && !isVoid) {
        stack.push(node);
        if (stack.length > maxDepth) maxDepth = stack.length;
      } else {
        const d = stack.length + 1;
        if (d > maxDepth) maxDepth = d;
      }
      continue;
    }
    const trimmed = tok.trim();
    if (trimmed && stack.length) {
      const cur = stack[stack.length - 1];
      cur.text = cur.text ? `${cur.text} ${trimmed}` : trimmed;
    }
  }
  for (let i = stack.length - 1; i >= 0; i--) {
    errors.push(`Unclosed tag <${stack[i].tag}>`);
  }
  if (!htmlMode && roots.length > 1) {
    errors.push(`XML requires a single root element (found ${roots.length})`);
  }
  return {
    valid: errors.length === 0 && nodeCount > 0,
    errors,
    nodeCount,
    maxDepth,
    tagCounts,
    roots
  };
}
function serializeNode(node, depth, step) {
  const pad = step > 0 ? " ".repeat(depth * step) : "";
  const nl = step > 0 ? "\n" : "";
  const attrStr = Object.entries(node.attrs).map(([k, v]) => v === true ? ` ${k}` : ` ${k}="${String(v).replace(/"/g, "&quot;")}"`).join("");
  if (!node.children.length && !node.text) {
    return `${pad}<${node.tag}${attrStr} />`;
  }
  if (!node.children.length) {
    return `${pad}<${node.tag}${attrStr}>${node.text}</${node.tag}>`;
  }
  const inner = [];
  if (node.text) inner.push(`${step > 0 ? " ".repeat((depth + 1) * step) : ""}${node.text}`);
  for (const ch of node.children) inner.push(serializeNode(ch, depth + 1, step));
  return `${pad}<${node.tag}${attrStr}>${nl}${inner.join(nl)}${nl}${pad}</${node.tag}>`;
}
function formatXml(rawSource, { indent = 2, htmlMode = false } = {}) {
  const parsed = parseXmlTree(rawSource, { htmlMode });
  const nl = indent > 0 ? "\n" : "";
  const formatted = parsed.roots.map((r) => serializeNode(r, 0, indent)).join(nl);
  return { ...parsed, formatted };
}

// src/index.mjs
var name = "xml-html-tree";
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
    path: "/xml-tree-api",
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, "http://127.0.0.1");
        const sub = url.pathname.slice("/xml-tree-api".length) || "/";
        if (req.method === "POST" && sub === "/parse") {
          const body = await readJsonBody(req);
          const result = formatXml(body.source ?? "", {
            indent: Number(body.indent ?? 2),
            htmlMode: Boolean(body.htmlMode)
          });
          sendJson(res, 200, { ok: true, ...result });
          return;
        }
        if (req.method === "GET" && sub === "/read") {
          const file = url.searchParams.get("file");
          if (!file) {
            sendJson(res, 400, { ok: false, error: "Missing ?file=" });
            return;
          }
          const src = await readFile(resolve(file), "utf8");
          const htmlMode = /\.html?$/i.test(file);
          sendJson(res, 200, { ok: true, file: resolve(file), ...formatXml(src, { indent: 2, htmlMode }) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "xml-html-tree: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "xml-fmt",
      description: "Validate and pretty-format a local XML or HTML file offline (zero tokens)",
      input: "<file.xml|file.html>",
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? "").trim();
        if (!file) return { kind: "error", text: "Usage: /xml-fmt <file.xml>" };
        try {
          const src = await readFile(resolve(file), "utf8");
          const htmlMode = /\.html?$/i.test(file);
          const res = formatXml(src, { indent: 2, htmlMode });
          const header = res.valid ? `Valid (${res.nodeCount} nodes, depth ${res.maxDepth}):` : `Errors (${res.errors.length}): ${res.errors.join("; ")}`;
          return { kind: res.valid ? "success" : "error", text: `${header}
${res.formatted.slice(0, 3e3)}` };
        } catch (err) {
          return { kind: "error", text: `XML format error: ${err.message}` };
        }
      }
    }), "xml-html-tree: /xml-fmt");
    cmdCtx.effect(() => commands.register({
      name: "xml-stats",
      description: "Inspect local XML/HTML node count, nesting depth, well-formedness & top tags (zero tokens)",
      input: "<file.xml|file.html>",
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? "").trim();
        if (!file) return { kind: "error", text: "Usage: /xml-stats <file.xml>" };
        try {
          const src = await readFile(resolve(file), "utf8");
          const htmlMode = /\.html?$/i.test(file);
          const p = parseXmlTree(src, { htmlMode });
          const topTags = Object.entries(p.tagCounts).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => `<${k}>: ${v}`).join(", ");
          const lines = [
            `Status: ${p.valid ? "WELL-FORMED" : `INVALID (${p.errors.length} error(s))`}`,
            `Nodes: ${p.nodeCount} | Max Depth: ${p.maxDepth}`,
            `Top Tags: ${topTags || "none"}`
          ];
          if (p.errors.length) lines.push(`Errors: ${p.errors.slice(0, 8).join("; ")}`);
          return { kind: p.valid ? "success" : "error", text: lines.join("\n") };
        } catch (err) {
          return { kind: "error", text: `XML stats error: ${err.message}` };
        }
      }
    }), "xml-html-tree: /xml-stats");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

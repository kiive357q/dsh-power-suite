// src/ascii-core.mjs
var BOX_STYLES = {
  rounded: { tl: "\u256D", tr: "\u256E", bl: "\u2570", br: "\u256F", h: "\u2500", v: "\u2502", ml: "\u251C", mr: "\u2524", tm: "\u252C", bm: "\u2534", x: "\u253C" },
  single: { tl: "\u250C", tr: "\u2510", bl: "\u2514", br: "\u2518", h: "\u2500", v: "\u2502", ml: "\u251C", mr: "\u2524", tm: "\u252C", bm: "\u2534", x: "\u253C" },
  double: { tl: "\u2554", tr: "\u2557", bl: "\u255A", br: "\u255D", h: "\u2550", v: "\u2551", ml: "\u2560", mr: "\u2563", tm: "\u2566", bm: "\u2569", x: "\u256C" },
  heavy: { tl: "\u250F", tr: "\u2513", bl: "\u2517", br: "\u251B", h: "\u2501", v: "\u2503", ml: "\u2523", mr: "\u252B", tm: "\u2533", bm: "\u253B", x: "\u254B" },
  ascii: { tl: "+", tr: "+", bl: "+", br: "+", h: "-", v: "|", ml: "+", mr: "+", tm: "+", bm: "+", x: "+" }
};
function displayWidth(str) {
  let w = 0;
  for (const ch of String(str ?? "")) {
    const cp = ch.codePointAt(0);
    const wide = cp >= 4352 && cp <= 4447 || cp >= 11904 && cp <= 42191 || cp >= 44032 && cp <= 55203 || cp >= 63744 && cp <= 64255 || cp >= 65040 && cp <= 65135 || cp >= 65280 && cp <= 65376 || cp >= 127744 && cp <= 129791;
    w += wide ? 2 : 1;
  }
  return w;
}
function padRight(str, width) {
  const diff = Math.max(0, width - displayWidth(str));
  return str + " ".repeat(diff);
}
function renderBox(text, { style = "rounded", title = "", padding = 1 } = {}) {
  const s = BOX_STYLES[style] || BOX_STYLES.rounded;
  const lines = String(text ?? "").split(/\r?\n/);
  const titleStr = title ? ` ${title} ` : "";
  const contentW = Math.max(displayWidth(titleStr), ...lines.map(displayWidth), 4);
  const innerW = contentW + padding * 2;
  const padStr = " ".repeat(padding);
  let top;
  if (titleStr) {
    const rem = Math.max(0, innerW - displayWidth(titleStr) - 1);
    top = `${s.tl}${s.h}${titleStr}${s.h.repeat(rem)}${s.tr}`;
  } else {
    top = `${s.tl}${s.h.repeat(innerW)}${s.tr}`;
  }
  const body = lines.map((ln) => `${s.v}${padStr}${padRight(ln, contentW)}${padStr}${s.v}`);
  const bottom = `${s.bl}${s.h.repeat(innerW)}${s.br}`;
  return [top, ...body, bottom].join("\n");
}
function renderFlow(steps, { style = "rounded", direction = "horizontal" } = {}) {
  const list = (Array.isArray(steps) ? steps : String(steps ?? "").split(/->|=>|→|,|\r?\n/)).map((x) => x.trim()).filter(Boolean);
  if (!list.length) return "";
  const s = BOX_STYLES[style] || BOX_STYLES.rounded;
  if (direction === "vertical") {
    const maxW = Math.max(...list.map(displayWidth), 4);
    const out = [];
    for (let i = 0; i < list.length; i++) {
      const box = renderBox(padRight(list[i], maxW), { style, padding: 1 });
      out.push(box);
      if (i < list.length - 1) {
        const mid2 = Math.floor((maxW + 4) / 2);
        out.push(`${" ".repeat(mid2)}\u2502`);
        out.push(`${" ".repeat(mid2)}\u25BC`);
      }
    }
    return out.join("\n");
  }
  const arrow = style === "ascii" ? " --> " : " \u2500\u2500\u25B6 ";
  const gap = " ".repeat(displayWidth(arrow));
  const top = [];
  const mid = [];
  const bot = [];
  for (let i = 0; i < list.length; i++) {
    const label = list[i];
    const w = displayWidth(label) + 2;
    top.push(`${s.tl}${s.h.repeat(w)}${s.tr}`);
    mid.push(`${s.v} ${label} ${s.v}`);
    bot.push(`${s.bl}${s.h.repeat(w)}${s.br}`);
    if (i < list.length - 1) {
      top.push(gap);
      mid.push(arrow);
      bot.push(gap);
    }
  }
  return [top.join(""), mid.join(""), bot.join("")].join("\n");
}
function renderPathTree(rawText) {
  const lines = String(rawText ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return "";
  const root = /* @__PURE__ */ new Map();
  for (const ln of lines) {
    const parts = ln.replace(/\\/g, "/").split("/").filter(Boolean);
    let cur = root;
    for (const seg of parts) {
      if (!cur.has(seg)) cur.set(seg, /* @__PURE__ */ new Map());
      cur = cur.get(seg);
    }
  }
  const out = [];
  function walk(map, prefix) {
    const entries = [...map.entries()];
    entries.forEach(([key, child], idx) => {
      const last = idx === entries.length - 1;
      out.push(`${prefix}${last ? "\u2514\u2500\u2500 " : "\u251C\u2500\u2500 "}${key}${child.size ? "/" : ""}`);
      if (child.size) walk(child, prefix + (last ? "    " : "\u2502   "));
    });
  }
  walk(root, "");
  return out.join("\n");
}
function renderBoxTable(rawText, { style = "single" } = {}) {
  const s = BOX_STYLES[style] || BOX_STYLES.single;
  const rows = String(rawText ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => l.split("|").map((c) => c.trim()));
  if (!rows.length) return "";
  const colCount = Math.max(...rows.map((r) => r.length));
  const widths = Array.from({ length: colCount }, () => 1);
  for (const r of rows) {
    for (let c = 0; c < colCount; c++) {
      widths[c] = Math.max(widths[c], displayWidth(r[c] ?? ""));
    }
  }
  const line = (l, m, r) => l + widths.map((w) => s.h.repeat(w + 2)).join(m) + r;
  const formatRow = (r) => s.v + widths.map((w, i) => ` ${padRight(r[i] ?? "", w)} `).join(s.v) + s.v;
  const out = [line(s.tl, s.tm, s.tr), formatRow(rows[0])];
  if (rows.length > 1) {
    out.push(line(s.ml, s.x, s.mr));
    for (let i = 1; i < rows.length; i++) out.push(formatRow(rows[i]));
  }
  out.push(line(s.bl, s.bm, s.br));
  return out.join("\n");
}

// src/index.mjs
var name = "ascii-diagram-box";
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
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
async function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: "prefix",
    path: "/ascii-box-api",
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, "http://127.0.0.1").pathname.slice("/ascii-box-api".length) || "/";
        if (req.method === "POST" && sub === "/render") {
          const body = await readJsonBody(req);
          const mode = body.mode || "box";
          let output = "";
          if (mode === "flow") output = renderFlow(body.input ?? "", { style: body.style, direction: body.direction });
          else if (mode === "tree") output = renderPathTree(body.input ?? "");
          else if (mode === "table") output = renderBoxTable(body.input ?? "", { style: body.style });
          else output = renderBox(body.input ?? "", { style: body.style, title: body.title });
          sendJson(res, 200, { ok: true, mode, output });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "ascii-diagram-box: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "ascii-box",
      description: "Wrap text in a CJK-aware rounded Unicode box for PRs & comments (zero tokens)",
      input: "<text>",
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? "").trim();
        if (!raw) return { kind: "error", text: "Usage: /ascii-box <text>" };
        return { kind: "success", text: renderBox(raw.replace(/\\n/g, "\n"), { style: "rounded" }) };
      }
    }), "ascii-diagram-box: /ascii-box");
    cmdCtx.effect(() => commands.register({
      name: "ascii-flow",
      description: 'Render an inline box flow diagram from "A -> B -> C" (zero tokens)',
      input: "<Step1 -> Step2 -> Step3>",
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? "").trim();
        if (!raw) return { kind: "error", text: "Usage: /ascii-flow Client -> Gateway -> Worker" };
        return { kind: "success", text: renderFlow(raw, { style: "rounded", direction: "horizontal" }) };
      }
    }), "ascii-diagram-box: /ascii-flow");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

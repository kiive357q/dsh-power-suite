// src/mermaid-core.mjs
var DIAGRAM_TEMPLATES = Object.freeze([
  {
    id: "rag-pipeline",
    name: "RAG Pipeline",
    code: 'flowchart LR\n  Q["User Query"] --> E["Embedder"]\n  E --> V["Vector + FTS5"]\n  V --> R["Reranker"]\n  R --> L["LLM Synthesis"]\n  L --> A["Cited Answer"]'
  },
  {
    id: "multi-agent",
    name: "Multi-Agent Hub",
    code: 'flowchart TD\n  U["User Goal"] --> O["Orchestrator"]\n  O --> W1["Research Worker"]\n  O --> W2["Coding Worker"]\n  O --> W3["Test Verifier"]\n  W1 --> M["Shared Memory"]\n  W2 --> M\n  W3 --> M'
  },
  {
    id: "auth-seq",
    name: "OAuth Sequence",
    code: "sequenceDiagram\n  Client->>AuthServer: Request Auth Code\n  AuthServer-->>Client: Redirect with Code\n  Client->>TokenAPI: Exchange Code + PKCE\n  TokenAPI-->>Client: Access + Refresh Token"
  },
  {
    id: "cicd",
    name: "CI/CD Pipeline",
    code: 'flowchart LR\n  Commit["Git Push"] --> Lint["Lint & Typecheck"]\n  Lint --> Test["Unit + E2E Tests"]\n  Test --> Pack["Build & Pack"]\n  Pack --> Release["GitHub Release"]'
  },
  {
    id: "state-machine",
    name: "Agent Lifecycle",
    code: "stateDiagram-v2\n  [*] --> Idle\n  Idle --> Thinking\n  Thinking --> ToolExec\n  ToolExec --> Replying\n  Replying --> Idle"
  },
  {
    id: "er-schema",
    name: "Memory ER Schema",
    code: "erDiagram\n  ENTITY ||--o{ OBSERVATION : has\n  ENTITY ||--o{ RELATION : links"
  }
]);
var VALID_HEADERS = /^(?:flowchart\s+(?:TD|TB|BT|RL|LR)|graph\s+(?:TD|TB|BT|RL|LR)|sequenceDiagram|stateDiagram(?:-v2)?|classDiagram|erDiagram|xychart-beta)\b/;
function lintMermaid(source) {
  const raw = String(source || "").trim();
  const lines = raw.split(/\r?\n/);
  const errors = [];
  const warnings = [];
  const nonEmpty = lines.map((l, idx) => ({ text: l.trim(), line: idx + 1 })).filter((x) => x.text && !x.text.startsWith("%%"));
  if (!nonEmpty.length) {
    return { ok: false, diagramType: null, errors: [{ line: 1, message: "Diagram source is empty." }], warnings };
  }
  const header = nonEmpty[0].text;
  if (!VALID_HEADERS.test(header)) {
    errors.push({ line: nonEmpty[0].line, message: `Unsupported or invalid Mermaid header: "${header}"` });
  }
  let subgraphDepth = 0;
  for (const { text, line } of nonEmpty.slice(1)) {
    if (/^subgraph\b/.test(text)) subgraphDepth += 1;
    if (text === "end") subgraphDepth -= 1;
    if (/<[a-z][^>]*>/i.test(text)) {
      warnings.push({ line, message: "HTML tag found in label; avoid raw HTML tags for cross-renderer portability." });
    }
    if (/\w+\[[^"\]]*\([^)]*\)[^\]]*\]/.test(text)) {
      warnings.push({ line, message: 'Unquoted parentheses inside [...] node label; wrap label in quotes e.g. id["Label (Info)"].' });
    }
  }
  if (subgraphDepth !== 0) {
    errors.push({ line: nonEmpty.at(-1).line, message: `Unbalanced subgraph/end blocks (balance=${subgraphDepth}).` });
  }
  const diagramType = header.split(/\s+/)[0];
  return { ok: errors.length === 0, diagramType, errors, warnings };
}
function escXml(s) {
  return String(s || "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}
function parseNodeToken(tok) {
  const clean = tok.trim();
  const m = /^([A-Za-z0-9_-]+)\s*(?:\["([^"]+)"\]|\[([^\]]+)\]|\("([^"]+)"\)|\(([^)]+)\)|\{([^}]+)\})?$/.exec(clean);
  if (!m) return { id: clean.replace(/[^A-Za-z0-9_-]/g, "_") || "node", label: clean };
  return { id: m[1], label: m[2] ?? m[3] ?? m[4] ?? m[5] ?? m[6] ?? m[1] };
}
function renderOfflineSvg(source) {
  const lint = lintMermaid(source);
  const lines = String(source || "").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("%%"));
  const header = lines[0] || "";
  if (header.startsWith("sequenceDiagram")) {
    const actors = [];
    const addActor = (a) => {
      if (a && !actors.includes(a)) actors.push(a);
    };
    const msgs = [];
    for (const ln of lines.slice(1)) {
      const m = /^([A-Za-z0-9_.-]+)\s*(-->>|->>|-->|->)\s*([A-Za-z0-9_.-]+)\s*:\s*(.+)$/.exec(ln);
      if (m) {
        addActor(m[1]);
        addActor(m[3]);
        msgs.push({ from: m[1], arrow: m[2], to: m[3], text: m[4].trim() });
      }
    }
    const colW = 150;
    const width = Math.max(360, actors.length * colW + 40);
    const height = Math.max(180, 90 + msgs.length * 44);
    const parts2 = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" height="${height}">`,
      '<defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="#60a5fa"/></marker></defs>',
      `<rect width="${width}" height="${height}" rx="10" fill="#0d1424"/>`
    ];
    actors.forEach((a, i) => {
      const x = 20 + i * colW + colW / 2;
      parts2.push(`<rect x="${x - 54}" y="14" width="108" height="30" rx="6" fill="#18243b" stroke="#60a5fa88"/>`);
      parts2.push(`<text x="${x}" y="33" text-anchor="middle" fill="#e6edf8" font-size="11" font-family="system-ui,sans-serif">${escXml(a)}</text>`);
      parts2.push(`<line x1="${x}" y1="44" x2="${x}" y2="${height - 16}" stroke="#334155" stroke-dasharray="4 4"/>`);
    });
    msgs.forEach((msg, idx) => {
      const x1 = 20 + actors.indexOf(msg.from) * colW + colW / 2;
      const x2 = 20 + actors.indexOf(msg.to) * colW + colW / 2;
      const y = 76 + idx * 42;
      const dashed = msg.arrow.startsWith("--") ? ' stroke-dasharray="5 3"' : "";
      parts2.push(`<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="#60a5fa" stroke-width="1.6"${dashed} marker-end="url(#arr)"/>`);
      parts2.push(`<text x="${(x1 + x2) / 2}" y="${y - 6}" text-anchor="middle" fill="#cbd5e1" font-size="10" font-family="system-ui,sans-serif">${escXml(msg.text.slice(0, 38))}</text>`);
    });
    parts2.push("</svg>");
    return { ok: lint.ok, svg: parts2.join("") };
  }
  const horizontal = /\b(LR|RL)\b/.test(header);
  const nodes = /* @__PURE__ */ new Map();
  const edges = [];
  for (const ln of lines.slice(1)) {
    const m = /^(.+?)\s*(?:-->|---|-\.->|==>)\s*(?:\|([^|]+)\|\s*)?(.+)$/.exec(ln);
    if (m) {
      const a = parseNodeToken(m[1]);
      const b = parseNodeToken(m[3]);
      if (!nodes.has(a.id)) nodes.set(a.id, a);
      else if (a.label !== a.id) nodes.get(a.id).label = a.label;
      if (!nodes.has(b.id)) nodes.set(b.id, b);
      else if (b.label !== b.id) nodes.get(b.id).label = b.label;
      edges.push({ from: a.id, to: b.id, label: (m[2] || "").trim() });
    }
  }
  const nodeList = [...nodes.values()];
  if (!nodeList.length) {
    return {
      ok: lint.ok,
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 80" width="100%" height="80"><rect width="360" height="80" rx="8" fill="#0d1424"/><text x="180" y="44" text-anchor="middle" fill="#93a6c8" font-size="12" font-family="system-ui">Add edges (e.g. A["Start"] --> B["End"]) for live offline SVG preview</text></svg>'
    };
  }
  const indeg = new Map(nodeList.map((n) => [n.id, 0]));
  for (const e of edges) indeg.set(e.to, (indeg.get(e.to) || 0) + 1);
  const level = /* @__PURE__ */ new Map();
  const queue = nodeList.filter((n) => (indeg.get(n.id) || 0) === 0).map((n) => n.id);
  if (!queue.length) queue.push(nodeList[0].id);
  for (const id of queue) level.set(id, 0);
  while (queue.length) {
    const cur = queue.shift();
    const curLv = level.get(cur) || 0;
    for (const e of edges) {
      if (e.from === cur && !level.has(e.to)) {
        level.set(e.to, curLv + 1);
        queue.push(e.to);
      }
    }
  }
  for (const n of nodeList) if (!level.has(n.id)) level.set(n.id, 0);
  const byLv = /* @__PURE__ */ new Map();
  for (const n of nodeList) {
    const lv = level.get(n.id);
    if (!byLv.has(lv)) byLv.set(lv, []);
    byLv.get(lv).push(n);
  }
  const boxW = 128;
  const boxH = 38;
  const gapX = horizontal ? 168 : 152;
  const gapY = horizontal ? 66 : 78;
  const coords = /* @__PURE__ */ new Map();
  let maxX = 200;
  let maxY = 120;
  for (const [lv, group] of [...byLv.entries()].sort((a, b) => a[0] - b[0])) {
    group.forEach((n, idx) => {
      const x = horizontal ? 24 + lv * gapX : 24 + idx * gapX;
      const y = horizontal ? 24 + idx * gapY : 24 + lv * gapY;
      coords.set(n.id, { x, y, cx: x + boxW / 2, cy: y + boxH / 2 });
      maxX = Math.max(maxX, x + boxW + 24);
      maxY = Math.max(maxY, y + boxH + 24);
    });
  }
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${maxX} ${maxY}" width="100%" height="${Math.min(360, maxY)}">`,
    '<defs><marker id="farr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="#60a5fa"/></marker></defs>',
    `<rect width="${maxX}" height="${maxY}" rx="10" fill="#0d1424"/>`
  ];
  for (const e of edges) {
    const p1 = coords.get(e.from);
    const p2 = coords.get(e.to);
    if (!p1 || !p2) continue;
    const x1 = horizontal ? p1.x + boxW : p1.cx;
    const y1 = horizontal ? p1.cy : p1.y + boxH;
    const x2 = horizontal ? p2.x : p2.cx;
    const y2 = horizontal ? p2.cy : p2.y;
    parts.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#60a5fa" stroke-width="1.6" marker-end="url(#farr)"/>`);
  }
  for (const n of nodeList) {
    const c = coords.get(n.id);
    parts.push(`<rect x="${c.x}" y="${c.y}" width="${boxW}" height="${boxH}" rx="8" fill="#162238" stroke="#60a5fa88"/>`);
    parts.push(`<text x="${c.cx}" y="${c.cy + 4}" text-anchor="middle" fill="#e6edf8" font-size="11" font-family="system-ui,sans-serif">${escXml(n.label.slice(0, 18))}</text>`);
  }
  parts.push("</svg>");
  return { ok: lint.ok, svg: parts.join("") };
}

// src/index.mjs
var name = "mermaid-studio";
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
    path: "/mermaid-studio-api",
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, "http://127.0.0.1").pathname.slice("/mermaid-studio-api".length) || "/";
        if (req.method === "GET" && sub === "/templates") {
          sendJson(res, 200, { ok: true, templates: DIAGRAM_TEMPLATES });
          return;
        }
        if (req.method === "POST" && sub === "/lint") {
          const body = await readJsonBody(req);
          const lint = lintMermaid(body.code);
          const rendered = renderOfflineSvg(body.code);
          sendJson(res, 200, { ...lint, svg: rendered.svg });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "mermaid-studio: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "mermaid-check",
      description: "Validate Mermaid diagram syntax & catch unquoted labels or unbalanced subgraphs (zero tokens)",
      input: "<mermaid-code>",
      handler: async (inv) => {
        const code = String(inv?.rawInput ?? "").trim();
        if (!code) return { kind: "error", text: "Usage: /mermaid-check flowchart LR\\nA --> B" };
        const res = lintMermaid(code);
        const notes = [
          ...res.errors.map((e) => `ERROR L${e.line}: ${e.message}`),
          ...res.warnings.map((w) => `WARN L${w.line}: ${w.message}`)
        ];
        if (res.ok && !notes.length) return { kind: "success", text: `Mermaid valid (${res.diagramType}), 0 warnings.` };
        return { kind: res.ok ? "success" : "error", text: notes.join("\n") };
      }
    }), "mermaid-studio: /mermaid-check");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

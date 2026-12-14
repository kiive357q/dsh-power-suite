// src/index.mjs
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// src/exporter.mjs
function redactSecrets(text) {
  let out = String(text || "");
  out = out.replace(/\bsk-(?:proj-|ant-|live-|test-)?[A-Za-z0-9_-]{24,}\b/g, "sk-***REDACTED***");
  out = out.replace(/\bgh[pousr]_[A-Za-z0-9]{25,}\b/g, "gh*_***REDACTED***");
  out = out.replace(/\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g, "AKIA***REDACTED***");
  out = out.replace(/-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, "[PRIVATE KEY REDACTED]");
  out = out.replace(/(Bearer\s+)[A-Za-z0-9._-]{20,}/gi, "$1***REDACTED***");
  return out;
}
function normalizeMessages(entries, { includeTools = false, redact = true } = {}) {
  const messages = [];
  for (const rawEntry of Array.isArray(entries) ? entries : []) {
    const ev = rawEntry?.event ?? rawEntry;
    if (!ev || typeof ev !== "object") continue;
    const type = String(ev.type || "");
    const data = ev.data ?? ev;
    const textOf = (val) => {
      if (typeof val === "string") return val;
      if (Array.isArray(val)) return val.map((p) => typeof p === "string" ? p : p?.text ?? "").join("\n");
      return val ? JSON.stringify(val, null, 2) : "";
    };
    let role = null;
    let body = "";
    if (type.includes("user") || ev.role === "user") {
      role = "user";
      body = textOf(data.content ?? data.text ?? ev.content);
    } else if (type.includes("assistant") || ev.role === "assistant") {
      role = "assistant";
      body = textOf(data.content ?? data.text ?? ev.content);
    } else if (includeTools && (type.includes("tool") || ev.role === "tool")) {
      role = "tool";
      body = textOf(data.output ?? data.result ?? data.arguments ?? ev.content);
    }
    body = body.trim();
    if (!role || !body) continue;
    messages.push({ role, content: redact ? redactSecrets(body) : body });
  }
  return messages;
}
function exportAsMarkdown(entries, { title = "DSH Session Export", includeTools = false, redact = true, exportedAt = (/* @__PURE__ */ new Date()).toISOString() } = {}) {
  const msgs = normalizeMessages(entries, { includeTools, redact });
  const lines = [
    "---",
    `title: "${String(title).replaceAll('"', '\\"')}"`,
    `exported_at: "${exportedAt}"`,
    `messages: ${msgs.length}`,
    `redacted: ${Boolean(redact)}`,
    "---",
    "",
    `# ${title}`,
    ""
  ];
  for (const m of msgs) {
    if (m.role === "user") {
      lines.push("## User", "", m.content, "");
    } else if (m.role === "assistant") {
      lines.push("## Assistant", "", m.content, "");
    } else {
      lines.push("<details><summary>Tool Output</summary>", "", "```text", m.content.slice(0, 4e3), "```", "", "</details>", "");
    }
  }
  return lines.join("\n");
}
function escHtml(s) {
  return String(s || "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}
function exportAsHtml(entries, { title = "DSH Session Export", includeTools = false, redact = true, theme = "dark", exportedAt = (/* @__PURE__ */ new Date()).toISOString() } = {}) {
  const msgs = normalizeMessages(entries, { includeTools, redact });
  const isLight = theme === "light";
  const bg = isLight ? "#f8fafc" : "#0b101b";
  const card = isLight ? "#ffffff" : "#131b2c";
  const ink = isLight ? "#0f172a" : "#e8eefc";
  const muted = isLight ? "#475569" : "#94a3b8";
  const blocks = msgs.map((m) => `
    <article class="msg msg-${m.role}">
      <header>${m.role.toUpperCase()}</header>
      <pre>${escHtml(m.content)}</pre>
    </article>`).join("\n");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escHtml(title)}</title>
<style>
  body { margin:0; padding:32px 20px; background:${bg}; color:${ink}; font:14px/1.6 system-ui,-apple-system,sans-serif; }
  main { max-width:860px; margin:0 auto; }
  h1 { margin:0 0 6px; font-size:22px; }
  .meta { color:${muted}; font-size:12px; margin-bottom:24px; }
  .msg { background:${card}; border:1px solid #64748b33; border-radius:10px; padding:14px 16px; margin-bottom:14px; }
  .msg header { font-size:11px; font-weight:700; letter-spacing:.8px; color:#60a5fa; margin-bottom:6px; }
  .msg-user header { color:#34d399; }
  .msg-tool header { color:#fbbf24; }
  .msg pre { margin:0; white-space:pre-wrap; font:inherit; }
</style>
</head>
<body><main>
  <h1>${escHtml(title)}</h1>
  <div class="meta">Exported ${escHtml(exportedAt)} \xB7 ${msgs.length} messages \xB7 Redacted: ${redact ? "Yes" : "No"}</div>
  ${blocks}
</main></body>
</html>`;
}
function exportAsJson(entries, { title = "DSH Session Export", includeTools = false, redact = true, exportedAt = (/* @__PURE__ */ new Date()).toISOString() } = {}) {
  const messages = normalizeMessages(entries, { includeTools, redact });
  return JSON.stringify({ title, exportedAt, redacted: Boolean(redact), count: messages.length, messages }, null, 2);
}

// src/index.mjs
var name = "session-exporter";
var inject = ["webServer"];
function exportDir() {
  const base = process.env.DSH_HOME ?? fileURLToPath(new URL("../.local-state/", import.meta.url));
  return resolve(join(base, "customizations", "session-exporter", "exports"));
}
function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store"
  });
  res.end(body);
}
async function readJsonBody(req, maxBytes = 4 * 1024 * 1024) {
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
    path: "/session-exporter-api",
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, "http://127.0.0.1").pathname.slice("/session-exporter-api".length) || "/";
        if (req.method === "POST" && sub === "/save") {
          const body = await readJsonBody(req);
          const fmt = ["md", "html", "json"].includes(body.format) ? body.format : "md";
          const opts = {
            title: String(body.title || "DSH Session Export").slice(0, 120),
            includeTools: Boolean(body.includeTools),
            redact: body.redact !== false,
            theme: body.theme === "light" ? "light" : "dark"
          };
          const content = fmt === "html" ? exportAsHtml(body.entries || [], opts) : fmt === "json" ? exportAsJson(body.entries || [], opts) : exportAsMarkdown(body.entries || [], opts);
          const slug = opts.title.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "session";
          const dir = exportDir();
          await mkdir(dir, { recursive: true });
          const filename = `${slug}-${Date.now()}.${fmt}`;
          const fullPath = join(dir, filename);
          await writeFile(fullPath, content, "utf8");
          sendJson(res, 200, { ok: true, filename, path: fullPath, bytes: Buffer.byteLength(content) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "session-exporter: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "export-dir",
      description: "Show local folder where exported DSH session transcripts are saved (zero tokens)",
      handler: async () => ({ kind: "success", text: `Session exports directory: ${exportDir()}` })
    }), "session-exporter: /export-dir");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

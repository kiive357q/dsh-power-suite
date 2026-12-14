// src/codec-core.mjs
var encoder = new TextEncoder();
var decoder = new TextDecoder();
function toHexDump(text, bytesPerRow = 16) {
  const bytes = encoder.encode(String(text ?? ""));
  const lines = [];
  for (let offset = 0; offset < bytes.length; offset += bytesPerRow) {
    const slice = bytes.slice(offset, offset + bytesPerRow);
    const addr = offset.toString(16).padStart(8, "0");
    const hexParts = [];
    for (let i = 0; i < bytesPerRow; i++) {
      hexParts.push(i < slice.length ? slice[i].toString(16).padStart(2, "0") : "  ");
    }
    const ascii = Array.from(slice, (b) => b >= 32 && b <= 126 ? String.fromCharCode(b) : ".").join("");
    lines.push(`${addr}: ${hexParts.join(" ")}  |${ascii}|`);
  }
  return { byteLength: bytes.length, dump: lines.join("\n") };
}
var HTML_ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
var HTML_NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\xA0", copy: "\xA9" };
function escapeHtmlEntities(str) {
  return String(str ?? "").replace(/[&<>"']/g, (ch) => HTML_ESC[ch]);
}
function unescapeHtmlEntities(str) {
  return String(str ?? "").replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (full, body) => {
    if (body.startsWith("#x") || body.startsWith("#X")) {
      const cp = parseInt(body.slice(2), 16);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : full;
    }
    if (body.startsWith("#")) {
      const cp = parseInt(body.slice(1), 10);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : full;
    }
    return Object.prototype.hasOwnProperty.call(HTML_NAMED, body) ? HTML_NAMED[body] : full;
  });
}
function bytesToBase64(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}
function base64ToBytes(b64) {
  const bin = atob(b64.replace(/\s+/g, ""));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function encodeDataUri(text, mime = "text/plain;charset=utf-8", asBase64 = true) {
  const s = String(text ?? "");
  if (asBase64) {
    return `data:${mime};base64,${bytesToBase64(encoder.encode(s))}`;
  }
  return `data:${mime},${encodeURIComponent(s)}`;
}
function inspectDataUri(uri) {
  const m = /^data:([^,]*),(.*)$/s.exec(String(uri ?? "").trim());
  if (!m) throw new Error("Not a valid data: URI");
  const meta = m[1];
  const payload = m[2];
  const isBase64 = /;base64$/i.test(meta);
  const mime = (isBase64 ? meta.slice(0, -7) : meta) || "text/plain;charset=US-ASCII";
  const bytes = isBase64 ? base64ToBytes(payload) : encoder.encode(decodeURIComponent(payload));
  const isTextLike = /^(text\/|application\/(?:json|xml|javascript)|image\/svg\+xml)/i.test(mime);
  return {
    mime,
    isBase64,
    byteLength: bytes.length,
    decodedText: isTextLike ? decoder.decode(bytes) : null
  };
}

// src/index.mjs
var name = "base-datauri-codec";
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
    path: "/codec-lab-api",
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, "http://127.0.0.1").pathname.slice("/codec-lab-api".length) || "/";
        if (req.method === "POST" && sub === "/hexdump") {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, ...toHexDump(body.text ?? "") });
          return;
        }
        if (req.method === "POST" && sub === "/datauri") {
          const body = await readJsonBody(req);
          if (body.uri) sendJson(res, 200, { ok: true, ...inspectDataUri(body.uri) });
          else sendJson(res, 200, { ok: true, uri: encodeDataUri(body.text ?? "", body.mime, body.base64 !== false) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "base-datauri-codec: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "hexdump",
      description: "Generate an xxd-style UTF-8 hex + ASCII dump of text offline (zero tokens)",
      input: "<text>",
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? "");
        if (!raw) return { kind: "error", text: "Usage: /hexdump Hello \u4E16\u754C" };
        const r = toHexDump(raw);
        return { kind: "success", text: `UTF-8 Bytes: ${r.byteLength}
${r.dump}` };
      }
    }), "base-datauri-codec: /hexdump");
    cmdCtx.effect(() => commands.register({
      name: "html-esc",
      description: "Escape or unescape HTML entities offline (zero tokens)",
      input: "<html-or-entities>",
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? "");
        if (!raw) return { kind: "error", text: 'Usage: /html-esc <div class="a">&</div>' };
        return {
          kind: "success",
          text: `Escaped:
${escapeHtmlEntities(raw)}

Unescaped:
${unescapeHtmlEntities(raw)}`
        };
      }
    }), "base-datauri-codec: /html-esc");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

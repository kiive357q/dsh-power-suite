// src/crypto-core.mjs
import { createHash, createHmac, randomBytes, randomInt, randomUUID } from "node:crypto";
var HASH_ALGOS = Object.freeze(["sha256", "sha512", "sha1", "md5"]);
function computeHashes(text, hmacSecret = "") {
  const input = String(text ?? "");
  const digests = {};
  for (const algo of HASH_ALGOS) {
    digests[algo] = createHash(algo).update(input, "utf8").digest("hex");
  }
  const hmac = hmacSecret ? {
    sha256: createHmac("sha256", hmacSecret).update(input, "utf8").digest("hex"),
    sha512: createHmac("sha512", hmacSecret).update(input, "utf8").digest("hex")
  } : null;
  return {
    bytes: Buffer.byteLength(input, "utf8"),
    digests,
    hmac
  };
}
function transformCodec(text, op) {
  const input = String(text ?? "");
  switch (op) {
    case "b64_enc":
      return Buffer.from(input, "utf8").toString("base64");
    case "b64_dec":
      return Buffer.from(input.trim(), "base64").toString("utf8");
    case "b64url_enc":
      return Buffer.from(input, "utf8").toString("base64url");
    case "b64url_dec":
      return Buffer.from(input.trim(), "base64url").toString("utf8");
    case "hex_enc":
      return Buffer.from(input, "utf8").toString("hex");
    case "hex_dec": {
      const clean = input.replace(/\s+/g, "");
      if (clean.length % 2 !== 0 || !/^[0-9a-f]*$/i.test(clean)) throw new Error("Invalid hex string");
      return Buffer.from(clean, "hex").toString("utf8");
    }
    case "url_enc":
      return encodeURIComponent(input);
    case "url_dec":
      return decodeURIComponent(input);
    default:
      throw new Error(`Unsupported codec operation: ${op}`);
  }
}
function estimateEntropyBits(str) {
  const s = String(str || "");
  if (!s) return 0;
  let pool = 0;
  if (/[a-z]/.test(s)) pool += 26;
  if (/[A-Z]/.test(s)) pool += 26;
  if (/[0-9]/.test(s)) pool += 10;
  if (/[^a-zA-Z0-9]/.test(s)) pool += 32;
  return Number((s.length * Math.log2(Math.max(2, pool))).toFixed(1));
}
function generateSecret({ kind = "password", length = 24, symbols = true } = {}) {
  if (kind === "uuid") {
    const value = randomUUID();
    return { kind, value, entropyBits: 122 };
  }
  if (kind === "hex") {
    const bytes = Math.max(8, Math.min(64, Math.floor(Number(length) / 2) || 16));
    const value = randomBytes(bytes).toString("hex");
    return { kind, value, entropyBits: bytes * 8 };
  }
  if (kind === "base64url") {
    const bytes = Math.max(8, Math.min(64, Number(length) || 24));
    const value = randomBytes(bytes).toString("base64url");
    return { kind, value, entropyBits: bytes * 8 };
  }
  const len = Math.max(8, Math.min(128, Number(length) || 24));
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789" + (symbols ? "!@#$%^&*_-+=?" : "");
  let out = "";
  for (let i = 0; i < len; i += 1) {
    out += chars[randomInt(0, chars.length)];
  }
  return { kind: "password", value: out, entropyBits: estimateEntropyBits(out) };
}

// src/index.mjs
var name = "crypto-codec-lab";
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
    path: "/crypto-lab-api",
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, "http://127.0.0.1").pathname.slice("/crypto-lab-api".length) || "/";
        if (req.method === "POST" && sub === "/hash") {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, ...computeHashes(body.text ?? "", body.hmacSecret ?? "") });
          return;
        }
        if (req.method === "POST" && sub === "/codec") {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, output: transformCodec(body.text ?? "", body.op) });
          return;
        }
        if (req.method === "POST" && sub === "/generate") {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, ...generateSecret(body) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "crypto-codec-lab: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "hash",
      description: "Compute SHA-256 and SHA-512 digests offline (zero tokens)",
      input: "<text>",
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? "");
        if (!raw) return { kind: "error", text: "Usage: /hash <text>" };
        const h = computeHashes(raw);
        return { kind: "success", text: `Bytes: ${h.bytes}
SHA-256: ${h.digests.sha256}
SHA-512: ${h.digests.sha512}` };
      }
    }), "crypto-codec-lab: /hash");
    cmdCtx.effect(() => commands.register({
      name: "gen-secret",
      description: "Generate a CSPRNG secret: /gen-secret [password|uuid|hex|base64url] [length]",
      input: "[password|uuid|hex|base64url] [length]",
      handler: async (inv) => {
        const [kind = "password", lenRaw] = String(inv?.rawInput ?? "").trim().split(/\s+/).filter(Boolean);
        const s = generateSecret({ kind, length: lenRaw ? Number(lenRaw) : void 0 });
        return { kind: "success", text: `${s.kind} (~${s.entropyBits} bits entropy):
${s.value}` };
      }
    }), "crypto-codec-lab: /gen-secret");
    cmdCtx.effect(() => commands.register({
      name: "b64",
      description: "Base64 encode/decode offline: /b64 <enc|dec> <text>",
      input: "<enc|dec> <text>",
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? "").trim();
        const sp = raw.indexOf(" ");
        if (sp < 0) return { kind: "error", text: "Usage: /b64 <enc|dec> <text>" };
        const mode = raw.slice(0, sp).toLowerCase();
        const text = raw.slice(sp + 1);
        const op = mode === "dec" ? "b64_dec" : "b64_enc";
        return { kind: "success", text: transformCodec(text, op) };
      }
    }), "crypto-codec-lab: /b64");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

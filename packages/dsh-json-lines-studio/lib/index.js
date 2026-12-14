// src/index.mjs
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

// src/jsonl-core.mjs
function analyzeJsonl(rawText) {
  const lines = String(rawText ?? "").split(/\r?\n/);
  const records = [];
  const errors = [];
  const keyFreq = {};
  let sftCount = 0;
  const roleCounts = {};
  let totalChars = 0;
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;
    try {
      const obj = JSON.parse(trimmed);
      records.push(obj);
      totalChars += trimmed.length;
      if (obj && typeof obj === "object" && !Array.isArray(obj)) {
        for (const k of Object.keys(obj)) keyFreq[k] = (keyFreq[k] ?? 0) + 1;
        if (Array.isArray(obj.messages)) {
          sftCount++;
          for (const msg of obj.messages) {
            if (msg && typeof msg.role === "string") {
              roleCounts[msg.role] = (roleCounts[msg.role] ?? 0) + 1;
            }
          }
        }
      }
    } catch (e) {
      errors.push({ line: i + 1, error: e.message });
    }
  }
  const topKeys = Object.entries(keyFreq).sort((a, b) => b[1] - a[1]).map(([key, count]) => ({ key, count }));
  return {
    valid: errors.length === 0 && records.length > 0,
    recordCount: records.length,
    errorCount: errors.length,
    errors,
    topKeys,
    sftRecords: sftCount,
    roleCounts,
    approxTokens: Math.ceil(totalChars / 3.6),
    records
  };
}
function jsonlToJsonArray(rawText) {
  const r = analyzeJsonl(rawText);
  return JSON.stringify(r.records, null, 2);
}
function jsonArrayToJsonl(rawJson) {
  const arr = JSON.parse(String(rawJson ?? "[]"));
  if (!Array.isArray(arr)) throw new Error("Input must be a JSON array");
  return arr.map((item) => JSON.stringify(item)).join("\n");
}

// src/index.mjs
var name = "json-lines-studio";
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
async function readJsonBody(req, maxBytes = 1024 * 1024) {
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
    path: "/jsonl-api",
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, "http://127.0.0.1").pathname.slice("/jsonl-api".length) || "/";
        if (req.method === "POST" && sub === "/analyze") {
          const body = await readJsonBody(req);
          const r = analyzeJsonl(body.text ?? "");
          sendJson(res, 200, { ok: true, ...r, records: r.records.slice(0, 100) });
          return;
        }
        if (req.method === "POST" && sub === "/to-array") {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, output: jsonlToJsonArray(body.text ?? "") });
          return;
        }
        if (req.method === "POST" && sub === "/from-array") {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, output: jsonArrayToJsonl(body.text ?? "[]") });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "json-lines-studio: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "jsonl-check",
      description: "Validate a local .jsonl / .ndjson dataset file & audit SFT chat message stats offline (zero tokens)",
      input: "<dataset.jsonl>",
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? "").trim();
        if (!file) return { kind: "error", text: "Usage: /jsonl-check <dataset.jsonl>" };
        try {
          const raw = await readFile(resolve(file), "utf8");
          const r = analyzeJsonl(raw);
          const lines = [
            `JSONL Status: ${r.valid ? "VALID" : "INVALID"} | Records: ${r.recordCount} | Errors: ${r.errorCount} | ~Tokens: ${r.approxTokens}`,
            `Top Keys: ${r.topKeys.slice(0, 8).map((k) => `${k.key}(${k.count})`).join(", ") || "none"}`
          ];
          if (r.sftRecords > 0) {
            lines.push(`Chat SFT Records: ${r.sftRecords} | Roles: ${JSON.stringify(r.roleCounts)}`);
          }
          if (r.errors.length) {
            lines.push("Errors:", ...r.errors.slice(0, 8).map((e) => `  L${e.line}: ${e.error}`));
          }
          return { kind: r.errorCount ? "error" : "success", text: lines.join("\n") };
        } catch (err) {
          return { kind: "error", text: `JSONL check error: ${err.message}` };
        }
      }
    }), "json-lines-studio: /jsonl-check");
    cmdCtx.effect(() => commands.register({
      name: "jsonl-sample",
      description: "Pretty-print the first N records of a local .jsonl file offline (zero tokens)",
      input: "<dataset.jsonl> [n=3]",
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? "").trim().split(/\s+/).filter(Boolean);
        if (!parts.length) return { kind: "error", text: "Usage: /jsonl-sample <dataset.jsonl> [n=3]" };
        try {
          const n = Math.max(1, Math.min(20, Number(parts[1]) || 3));
          const raw = await readFile(resolve(parts[0]), "utf8");
          const r = analyzeJsonl(raw);
          return {
            kind: "success",
            text: JSON.stringify(r.records.slice(0, n), null, 2).slice(0, 3200)
          };
        } catch (err) {
          return { kind: "error", text: `JSONL sample error: ${err.message}` };
        }
      }
    }), "json-lines-studio: /jsonl-sample");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

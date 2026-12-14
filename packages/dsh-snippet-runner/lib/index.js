// src/index.mjs
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// src/sandbox.mjs
import vm from "node:vm";
import { inspect } from "node:util";
var BUILTIN_SNIPPETS = Object.freeze([
  {
    id: "stats-p95",
    title: "Latency Stats (Avg / Median / P95)",
    code: [
      "const samples = [12, 18, 15, 22, 19, 95, 14, 17, 21, 16].sort((a, b) => a - b);",
      "const avg = samples.reduce((s, x) => s + x, 0) / samples.length;",
      "const p95 = samples[Math.min(samples.length - 1, Math.floor(samples.length * 0.95))];",
      'console.log("count:", samples.length, "min:", samples[0], "max:", samples.at(-1));',
      "({ avg: Number(avg.toFixed(2)), p95 })"
    ].join("\n")
  },
  {
    id: "byte-calc",
    title: "VRAM / Model Weight Size Estimator",
    code: [
      "const paramsB = 8; // 8B model",
      "const bits = 4;    // INT4 / Q4_K_M",
      "const weightsGB = (paramsB * 1e9 * (bits / 8)) / (1024 ** 3);",
      "const overheadGB = weightsGB * 1.18;",
      "({ weightsGB: Number(weightsGB.toFixed(2)), estVramGB: Number(overheadGB.toFixed(2)) })"
    ].join("\n")
  },
  {
    id: "csv-to-json",
    title: "Quick CSV -> JSON Objects",
    code: [
      'const csv = "name,tier,ms\\nL0,NPU,18\\nL1,iGPU,64\\nL2,RTX,32";',
      'const [hdr, ...rows] = csv.trim().split("\\n").map((r) => r.split(","));',
      "rows.map((r) => Object.fromEntries(hdr.map((k, i) => [k, r[i]])))"
    ].join("\n")
  },
  {
    id: "date-diff",
    title: "UTC Date Diff & Epoch Math",
    code: [
      'const start = new Date("2026-01-01T00:00:00Z");',
      'const end = new Date("2026-12-31T23:59:59Z");',
      "const days = Math.round((end - start) / 86400000);",
      "({ days, startEpoch: Math.floor(start / 1000), endEpoch: Math.floor(end / 1000) })"
    ].join("\n")
  }
]);
function formatVal(val) {
  if (typeof val === "string") return val;
  return inspect(val, { depth: 4, maxArrayLength: 60, breakLength: 80 });
}
function runJsSandbox(code, { timeoutMs = 1200 } = {}) {
  const src = String(code ?? "").trim();
  if (!src) {
    return { ok: false, error: "Code is empty", logs: [], result: "", durationMs: 0 };
  }
  if (src.length > 32 * 1024) {
    return { ok: false, error: "Snippet exceeds 32KB limit", logs: [], result: "", durationMs: 0 };
  }
  const capTimeout = Math.max(50, Math.min(3e3, Number(timeoutMs) || 1200));
  const logs = [];
  const pushLog = (level, args) => {
    if (logs.length >= 100) return;
    logs.push({ level, text: args.map(formatVal).join(" ") });
  };
  const sandbox = /* @__PURE__ */ Object.create(null);
  sandbox.console = Object.freeze({
    log: (...a) => pushLog("log", a),
    info: (...a) => pushLog("info", a),
    warn: (...a) => pushLog("warn", a),
    error: (...a) => pushLog("error", a)
  });
  sandbox.Math = Math;
  sandbox.Date = Date;
  sandbox.JSON = JSON;
  sandbox.URL = URL;
  sandbox.URLSearchParams = URLSearchParams;
  sandbox.TextEncoder = TextEncoder;
  sandbox.TextDecoder = TextDecoder;
  sandbox.atob = atob;
  sandbox.btoa = btoa;
  const ctx = vm.createContext(sandbox, {
    codeGeneration: { strings: false, wasm: false }
  });
  const t0 = performance.now();
  try {
    const script = new vm.Script(`"use strict";
${src}`, { filename: "snippet.js" });
    const val = script.runInContext(ctx, { timeout: capTimeout });
    const durationMs = Number((performance.now() - t0).toFixed(2));
    return {
      ok: true,
      result: val === void 0 ? "undefined" : formatVal(val),
      logs,
      durationMs
    };
  } catch (err) {
    const durationMs = Number((performance.now() - t0).toFixed(2));
    return {
      ok: false,
      error: String(err?.message || err),
      logs,
      result: "",
      durationMs
    };
  }
}

// src/index.mjs
var name = "snippet-runner";
var inject = ["webServer"];
function storeFile() {
  const base = process.env.DSH_HOME ?? fileURLToPath(new URL("../.local-state/", import.meta.url));
  return resolve(join(base, "customizations", "snippet-runner", "snippets.json"));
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
  const file = storeFile();
  let customSnippets = [];
  try {
    const saved = JSON.parse(await readFile(file, "utf8"));
    if (Array.isArray(saved.snippets)) customSnippets = saved.snippets;
  } catch {
  }
  const persist = async () => {
    await mkdir(resolve(file, ".."), { recursive: true });
    await writeFile(file, JSON.stringify({ version: 1, snippets: customSnippets }, null, 2), "utf8");
  };
  const allSnippets = () => [
    ...BUILTIN_SNIPPETS.map((s) => ({ ...s, builtin: true })),
    ...customSnippets.map((s) => ({ ...s, builtin: false }))
  ];
  ctx.effect(() => ctx.webServer.register({
    kind: "prefix",
    path: "/snippet-runner-api",
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, "http://127.0.0.1");
        const sub = url.pathname.slice("/snippet-runner-api".length) || "/";
        if (req.method === "GET" && sub === "/snippets") {
          sendJson(res, 200, { ok: true, snippets: allSnippets() });
          return;
        }
        if (req.method === "POST" && sub === "/snippets") {
          const body = await readJsonBody(req);
          const title = String(body.title || "").trim().slice(0, 64);
          const code = String(body.code || "").trim().slice(0, 32 * 1024);
          if (!title || !code) {
            sendJson(res, 400, { ok: false, error: "Both title and code are required" });
            return;
          }
          const id = String(body.id || title.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") || `snip-${Date.now().toString(36)}`).slice(0, 40);
          const item = { id, title, code, updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
          const idx = customSnippets.findIndex((s) => s.id === id);
          if (idx >= 0) customSnippets[idx] = item;
          else customSnippets.unshift(item);
          await persist();
          sendJson(res, 200, { ok: true, snippet: item, snippets: allSnippets() });
          return;
        }
        if (req.method === "DELETE" && sub === "/snippets") {
          const id = String(url.searchParams.get("id") || "").trim();
          const before = customSnippets.length;
          customSnippets = customSnippets.filter((s) => s.id !== id);
          if (customSnippets.length === before) {
            sendJson(res, 404, { ok: false, error: `Custom snippet "${id}" not found` });
            return;
          }
          await persist();
          sendJson(res, 200, { ok: true, deleted: id, snippets: allSnippets() });
          return;
        }
        if (req.method === "POST" && sub === "/run") {
          const body = await readJsonBody(req);
          const out = runJsSandbox(body.code, { timeoutMs: body.timeoutMs });
          sendJson(res, 200, out);
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "snippet-runner: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "eval-js",
      description: "Run a JavaScript expression in an isolated Node VM sandbox (no fs/process, 1.2s timeout, zero tokens)",
      input: "<js expression>",
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? "").trim();
        if (!raw) return { kind: "error", text: "Usage: /eval-js 2 ** 16" };
        const res = runJsSandbox(raw, { timeoutMs: 1200 });
        if (!res.ok) return { kind: "error", text: `Sandbox error (${res.durationMs}ms): ${res.error}` };
        const logLines = res.logs.map((l) => `[${l.level}] ${l.text}`);
        const parts = [...logLines, `=> ${res.result} (${res.durationMs}ms)`];
        return { kind: "success", text: parts.join("\n") };
      }
    }), "snippet-runner: /eval-js");
    cmdCtx.effect(() => commands.register({
      name: "snippets",
      description: "List saved & built-in JS sandbox snippets (zero tokens)",
      handler: async () => {
        const list = allSnippets();
        const rows = list.map((s) => `\u2022 ${s.id}${s.builtin ? "" : " [saved]"} \u2014 ${s.title}`);
        return { kind: "success", text: `JS Snippets (${list.length}):
${rows.join("\n")}` };
      }
    }), "snippet-runner: /snippets");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

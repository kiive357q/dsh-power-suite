// src/index.mjs
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// src/prober.mjs
var BLOCKED_HOSTS = /* @__PURE__ */ new Set(["169.254.169.254", "metadata.google.internal", "metadata.goog"]);
var DEFAULT_TARGETS = Object.freeze([
  { id: "ai-gateway", name: "Local AI Gateway", url: "http://127.0.0.1:4000/sys/health" },
  { id: "ollama", name: "Ollama API", url: "http://127.0.0.1:11434/api/tags" },
  { id: "dev-web", name: "Local Web Dev", url: "http://127.0.0.1:3000/" },
  { id: "vite", name: "Vite Dev Server", url: "http://127.0.0.1:5173/" },
  { id: "fastapi", name: "Local API (8000)", url: "http://127.0.0.1:8000/health" }
]);
function validateProbeUrl(raw) {
  let u;
  try {
    u = new URL(String(raw || "").trim());
  } catch {
    throw new Error("Invalid URL");
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") {
    throw new Error(`Unsupported protocol: ${u.protocol}`);
  }
  if (BLOCKED_HOSTS.has(u.hostname.toLowerCase())) {
    throw new Error(`Blocked metadata host: ${u.hostname}`);
  }
  return u.toString();
}
async function probeEndpoint(target, { timeoutMs = 2500 } = {}) {
  const safeUrl = validateProbeUrl(target.url || target);
  const cap = Math.max(300, Math.min(1e4, Number(timeoutMs) || 2500));
  const t0 = performance.now();
  try {
    const res = await fetch(safeUrl, { method: "GET", signal: AbortSignal.timeout(cap) });
    const latencyMs = Math.round(performance.now() - t0);
    return {
      id: target.id || safeUrl,
      name: target.name || safeUrl,
      url: safeUrl,
      online: res.ok,
      status: res.status,
      latencyMs,
      error: null,
      checkedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
  } catch (err) {
    const latencyMs = Math.round(performance.now() - t0);
    return {
      id: target.id || safeUrl,
      name: target.name || safeUrl,
      url: safeUrl,
      online: false,
      status: 0,
      latencyMs,
      error: String(err?.cause?.code || err?.name || err?.message || "unreachable"),
      checkedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
}
async function probeAllEndpoints(targets, options = {}) {
  return Promise.all((Array.isArray(targets) ? targets : []).map((t) => probeEndpoint(t, options)));
}

// src/index.mjs
var name = "health-monitor";
var inject = ["webServer"];
function storeFile() {
  const base = process.env.DSH_HOME ?? fileURLToPath(new URL("../.local-state/", import.meta.url));
  return resolve(join(base, "customizations", "health-monitor", "targets.json"));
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
async function readJsonBody(req, maxBytes = 64 * 1024) {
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
  let targets = [...DEFAULT_TARGETS];
  try {
    const saved = JSON.parse(await readFile(file, "utf8"));
    if (Array.isArray(saved.targets) && saved.targets.length) targets = saved.targets;
  } catch {
  }
  const persist = async () => {
    await mkdir(resolve(file, ".."), { recursive: true });
    await writeFile(file, JSON.stringify({ version: 1, targets }, null, 2), "utf8");
  };
  ctx.effect(() => ctx.webServer.register({
    kind: "prefix",
    path: "/health-monitor-api",
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, "http://127.0.0.1");
        const sub = url.pathname.slice("/health-monitor-api".length) || "/";
        if (req.method === "GET" && sub === "/check") {
          const results = await probeAllEndpoints(targets);
          const onlineCount = results.filter((r) => r.online).length;
          sendJson(res, 200, { ok: true, onlineCount, total: results.length, results });
          return;
        }
        if (req.method === "POST" && sub === "/targets") {
          const body = await readJsonBody(req);
          const safeUrl = validateProbeUrl(body.url);
          const nameText = String(body.name || safeUrl).trim().slice(0, 64);
          const id = String(body.id || nameText.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") || `svc-${Date.now().toString(36)}`).slice(0, 40);
          const item = { id, name: nameText, url: safeUrl };
          const idx = targets.findIndex((t) => t.id === id);
          if (idx >= 0) targets[idx] = item;
          else targets.push(item);
          await persist();
          sendJson(res, 200, { ok: true, target: item, targets });
          return;
        }
        if (req.method === "DELETE" && sub === "/targets") {
          const id = String(url.searchParams.get("id") || "").trim();
          targets = targets.filter((t) => t.id !== id);
          await persist();
          sendJson(res, 200, { ok: true, deleted: id, targets });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "health-monitor: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "probe",
      description: "Probe a single HTTP/HTTPS endpoint for status code & latency (zero tokens)",
      input: "<url>",
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? "").trim();
        if (!raw) return { kind: "error", text: "Usage: /probe http://127.0.0.1:4000/sys/health" };
        try {
          const r = await probeEndpoint({ name: raw, url: raw });
          return {
            kind: r.online ? "success" : "error",
            text: r.online ? `UP ${r.status} (${r.latencyMs}ms) \u2014 ${r.url}` : `DOWN (${r.status || r.error}, ${r.latencyMs}ms) \u2014 ${r.url}`
          };
        } catch (err) {
          return { kind: "error", text: `Probe rejected: ${err.message}` };
        }
      }
    }), "health-monitor: /probe");
    cmdCtx.effect(() => commands.register({
      name: "services-health",
      description: "Check all configured local dev & AI endpoints concurrently (zero tokens)",
      handler: async () => {
        const results = await probeAllEndpoints(targets);
        const rows = results.map((r) => `\u2022 [${r.online ? "UP" : "DOWN"}] ${r.name} \u2014 ${r.online ? `HTTP ${r.status}` : r.error || `HTTP ${r.status}`} (${r.latencyMs}ms)`);
        const up = results.filter((r) => r.online).length;
        return { kind: "success", text: `Services Health (${up}/${results.length} online):
${rows.join("\n")}` };
      }
    }), "health-monitor: /services-health");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

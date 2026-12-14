// src/index.mjs
import { readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

// src/envgen-core.mjs
var SECRET_KEY_RE = /(?:SECRET|TOKEN|KEY|PASS|PWD|CREDENTIAL|AUTH|PRIVATE|COOKIE|SIGNING|DSN|CONN)/i;
function classifyPlaceholder(key, val) {
  const clean = String(val ?? "").trim().replace(/^['"]|['"]$/g, "");
  if (!clean) return { kind: "empty", placeholder: "" };
  if (SECRET_KEY_RE.test(key)) return { kind: "secret", placeholder: `YOUR_${key}` };
  if (/^(true|false)$/i.test(clean)) return { kind: "boolean", placeholder: clean.toLowerCase() };
  if (/^\d+$/.test(clean) && clean.length <= 6) return { kind: "integer", placeholder: clean };
  if (/^https?:\/\/(localhost|127\.0\.0\.1)/i.test(clean)) return { kind: "local_url", placeholder: clean };
  if (/^https?:\/\//i.test(clean)) return { kind: "url", placeholder: "https://example.com" };
  if (/^[a-z]+:\/\/.+@/i.test(clean)) return { kind: "secret_uri", placeholder: `YOUR_${key}` };
  return { kind: "string", placeholder: `<${key.toLowerCase()}>` };
}
function analyzeDotEnv(rawText) {
  const lines = String(rawText || "").split(/\r?\n/);
  const keys = [];
  const seen = /* @__PURE__ */ new Map();
  const duplicates = [];
  const emptyKeys = [];
  const templateLines = [];
  for (let idx = 0; idx < lines.length; idx += 1) {
    const line = lines[idx];
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      templateLines.push(line);
      continue;
    }
    const m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/.exec(line);
    if (!m) {
      templateLines.push(`# (unparsed line ${idx + 1})`);
      continue;
    }
    const key = m[1];
    const rawVal = m[2] ?? "";
    const { kind, placeholder } = classifyPlaceholder(key, rawVal);
    if (seen.has(key)) {
      duplicates.push({ key, firstLine: seen.get(key), dupLine: idx + 1 });
    } else {
      seen.set(key, idx + 1);
    }
    if (kind === "empty") emptyKeys.push(key);
    keys.push({
      key,
      line: idx + 1,
      kind,
      sensitive: kind === "secret" || kind === "secret_uri",
      placeholder
    });
    templateLines.push(`${key}=${placeholder}`);
  }
  return {
    totalKeys: keys.length,
    uniqueKeys: seen.size,
    sensitiveCount: keys.filter((k) => k.sensitive).length,
    duplicates,
    emptyKeys,
    keys,
    exampleTemplate: templateLines.join("\n").trim() + "\n"
  };
}

// src/index.mjs
var name = "env-template-gen";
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
  const defaultCwd = () => process.env.DSH_ENV_GEN_CWD || process.cwd();
  ctx.effect(() => ctx.webServer.register({
    kind: "prefix",
    path: "/env-template-api",
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, "http://127.0.0.1");
        const sub = url.pathname.slice("/env-template-api".length) || "/";
        if (req.method === "GET" && sub === "/inspect") {
          const dir = resolve(url.searchParams.get("cwd") || defaultCwd());
          const envPath = join(dir, ".env");
          const content = await readFile(envPath, "utf8");
          sendJson(res, 200, { ok: true, dir, ...analyzeDotEnv(content) });
          return;
        }
        if (req.method === "POST" && sub === "/write-example") {
          const body = await readJsonBody(req);
          const dir = resolve(String(body.cwd || defaultCwd()));
          const content = await readFile(join(dir, ".env"), "utf8");
          const analyzed = analyzeDotEnv(content);
          const outPath = join(dir, ".env.example");
          await writeFile(outPath, analyzed.exampleTemplate, "utf8");
          sendJson(res, 200, { ok: true, written: outPath, totalKeys: analyzed.totalKeys, sensitiveCount: analyzed.sensitiveCount });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "env-template-gen: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "gen-env-example",
      description: "Generate a zero-leak .env.example preview from a workspace .env file (zero tokens)",
      input: "[workspace-dir]",
      handler: async (inv) => {
        const dir = resolve(String(inv?.rawInput ?? "").trim() || defaultCwd());
        try {
          const a = analyzeDotEnv(await readFile(join(dir, ".env"), "utf8"));
          return {
            kind: "success",
            text: `Safe .env.example (${a.uniqueKeys} keys, ${a.sensitiveCount} masked secrets, ${a.duplicates.length} duplicates):

${a.exampleTemplate}`
          };
        } catch (err) {
          return { kind: "error", text: `Failed to read .env in ${dir}: ${err.message}` };
        }
      }
    }), "env-template-gen: /gen-env-example");
    cmdCtx.effect(() => commands.register({
      name: "env-keys",
      description: "List .env key names, inferred types & duplicate warnings without revealing values (zero tokens)",
      input: "[workspace-dir]",
      handler: async (inv) => {
        const dir = resolve(String(inv?.rawInput ?? "").trim() || defaultCwd());
        try {
          const a = analyzeDotEnv(await readFile(join(dir, ".env"), "utf8"));
          const rows = a.keys.map((k) => `\u2022 ${k.key} [${k.kind}${k.sensitive ? ", masked" : ""}] (L${k.line})`);
          const dupNote = a.duplicates.length ? `
Duplicates: ${a.duplicates.map((d) => `${d.key}(L${d.firstLine},L${d.dupLine})`).join(", ")}` : "";
          return { kind: "success", text: `Keys (${a.totalKeys}):
${rows.join("\n")}${dupNote}` };
        } catch (err) {
          return { kind: "error", text: `Failed to inspect .env: ${err.message}` };
        }
      }
    }), "env-template-gen: /env-keys");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

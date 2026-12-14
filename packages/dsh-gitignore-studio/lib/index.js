// src/index.mjs
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

// src/gi-core.mjs
var GITIGNORE_PRESETS = {
  node: ["node_modules/", "npm-debug.log*", "yarn-error.log*", "pnpm-debug.log*", ".env", ".env.local", "dist/", "build/", "coverage/", ".cache/"],
  python: ["__pycache__/", "*.py[cod]", ".venv/", "venv/", ".pytest_cache/", ".mypy_cache/", ".ruff_cache/", "*.egg-info/", "dist/", "build/", ".env"],
  rust: ["target/", "**/*.rs.bk", "*.pdb"],
  go: ["bin/", "*.exe", "*.test", "*.out", "vendor/"],
  docker: [".dockerignore", "*.log", "docker-compose.override.yml"],
  "ai-ml": ["*.ckpt", "*.safetensors", "*.gguf", "*.onnx", "*.pt", "*.pth", "wandb/", ".huggingface/", "checkpoints/"],
  macos: [".DS_Store", ".AppleDouble", ".LSOverride", "._*"],
  windows: ["Thumbs.db", "ehthumbs.db", "Desktop.ini", "$RECYCLE.BIN/"],
  ide: [".vscode/*", "!.vscode/extensions.json", ".idea/", "*.swp", "*.swo", "*~"]
};
function composeGitignore(presetNames = ["node", "macos", "windows"]) {
  const seen = /* @__PURE__ */ new Set();
  const sections = [];
  for (const raw of presetNames) {
    const key = String(raw).trim().toLowerCase();
    const rules = GITIGNORE_PRESETS[key];
    if (!rules) continue;
    const fresh = [];
    for (const r of rules) {
      if (!seen.has(r)) {
        seen.add(r);
        fresh.push(r);
      }
    }
    if (fresh.length) {
      sections.push(`# === ${key} ===
${fresh.join("\n")}`);
    }
  }
  return sections.join("\n\n") + (sections.length ? "\n" : "");
}
function globToRegex(glob) {
  let out = "";
  for (let i = 0; i < glob.length; i++) {
    const ch = glob[i];
    if (ch === "*") {
      if (glob[i + 1] === "*") {
        if (glob[i + 2] === "/") {
          out += "(?:.*/)?";
          i += 2;
        } else {
          out += ".*";
          i += 1;
        }
      } else {
        out += "[^/]*";
      }
    } else if (ch === "?") {
      out += "[^/]";
    } else if ("\\^$.|+()[]{}".includes(ch)) {
      out += `\\${ch}`;
    } else {
      out += ch;
    }
  }
  return out;
}
function compileRule(rawLine, lineNumber) {
  const trimmed = rawLine.trim();
  if (!trimmed || trimmed.startsWith("#")) return null;
  let rule = trimmed;
  let negated = false;
  if (rule.startsWith("!")) {
    negated = true;
    rule = rule.slice(1);
  }
  if (!rule) return null;
  const dirOnly = rule.endsWith("/");
  if (dirOnly) rule = rule.slice(0, -1);
  const anchored = rule.startsWith("/");
  if (anchored) rule = rule.slice(1);
  const hasSlash = rule.includes("/");
  const body = globToRegex(rule);
  let rx;
  if (anchored || hasSlash) {
    rx = new RegExp(`^${body}(?:/.*)?$`);
  } else {
    rx = new RegExp(`(?:^|/)${body}(?:/.*)?$`);
  }
  return { raw: trimmed, lineNumber, negated, dirOnly, rx };
}
function testGitignorePath(rulesText, targetPath, { isDir = false } = {}) {
  const normalized = String(targetPath ?? "").replace(/\\/g, "/").replace(/^\/+/, "");
  const pathIsDir = isDir || normalized.endsWith("/");
  const cleanPath = normalized.replace(/\/+$/, "");
  const lines = String(rulesText ?? "").split(/\r?\n/);
  let ignored = false;
  let matchedRule = null;
  let matchedLine = null;
  const trace = [];
  for (let i = 0; i < lines.length; i++) {
    const compiled = compileRule(lines[i], i + 1);
    if (!compiled) continue;
    let hit = false;
    if (compiled.dirOnly) {
      const segments = cleanPath.split("/");
      const maxCheck = pathIsDir ? segments.length : segments.length - 1;
      for (let d = 1; d <= maxCheck; d++) {
        if (compiled.rx.test(segments.slice(0, d).join("/"))) {
          hit = true;
          break;
        }
      }
    } else {
      hit = compiled.rx.test(cleanPath);
    }
    if (hit) {
      ignored = !compiled.negated;
      matchedRule = compiled.raw;
      matchedLine = compiled.lineNumber;
      trace.push({ line: compiled.lineNumber, rule: compiled.raw, action: compiled.negated ? "UNIGNORE" : "IGNORE" });
    }
  }
  return { path: cleanPath, isDir: pathIsDir, ignored, matchedRule, matchedLine, trace };
}

// src/index.mjs
var name = "gitignore-studio";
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
    path: "/gitignore-api",
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, "http://127.0.0.1").pathname.slice("/gitignore-api".length) || "/";
        if (req.method === "POST" && sub === "/compose") {
          const body = await readJsonBody(req);
          const presets = Array.isArray(body.presets) ? body.presets : ["node"];
          sendJson(res, 200, { ok: true, content: composeGitignore(presets), available: Object.keys(GITIGNORE_PRESETS) });
          return;
        }
        if (req.method === "POST" && sub === "/test") {
          const body = await readJsonBody(req);
          const resObj = testGitignorePath(body.rules ?? "", body.path ?? "", { isDir: Boolean(body.isDir) });
          sendJson(res, 200, { ok: true, ...resObj });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "gitignore-studio: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "gi-compose",
      description: "Generate a deduplicated .gitignore from presets (node,python,rust,go,docker,ai-ml,macos,windows,ide) (zero tokens)",
      input: "<preset1,preset2,...>",
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? "").trim();
        const presets = raw ? raw.split(/[,\s]+/).filter(Boolean) : ["node", "python", "macos", "windows"];
        const out = composeGitignore(presets);
        if (!out) return { kind: "error", text: `Unknown presets. Available: ${Object.keys(GITIGNORE_PRESETS).join(", ")}` };
        return { kind: "success", text: out.trimEnd() };
      }
    }), "gitignore-studio: /gi-compose");
    cmdCtx.effect(() => commands.register({
      name: "gi-test",
      description: "Test if a path matches a .gitignore pattern or local .gitignore file (zero tokens)",
      input: "<pattern-or-gitignore-file> <target-path>",
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? "").trim().split(/\s+/).filter(Boolean);
        if (parts.length < 2) return { kind: "error", text: "Usage: /gi-test <pattern-or-.gitignore> <path>" };
        let rules = parts[0];
        try {
          if (parts[0].includes("gitignore") || parts[0].includes("/") || parts[0].includes("\\")) {
            rules = await readFile(resolve(parts[0]), "utf8");
          }
        } catch {
        }
        const r = testGitignorePath(rules, parts[1]);
        const detail = r.matchedRule ? `matched rule "${r.matchedRule}" (line ${r.matchedLine})` : "no matching rule";
        return { kind: "success", text: `${r.path} -> ${r.ignored ? "IGNORED" : "TRACKED"} (${detail})` };
      }
    }), "gitignore-studio: /gi-test");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

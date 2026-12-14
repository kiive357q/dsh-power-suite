// src/index.mjs
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

// src/toml-core.mjs
function stripComment(line) {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle && line[i - 1] !== "\\") inDouble = !inDouble;
    else if (ch === "#" && !inSingle && !inDouble) return line.slice(0, i);
  }
  return line;
}
function splitTopLevel(str, sep = ",") {
  const parts = [];
  let cur = "";
  let depthSq = 0;
  let depthCurly = 0;
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle && str[i - 1] !== "\\") inDouble = !inDouble;
    else if (!inSingle && !inDouble) {
      if (ch === "[") depthSq += 1;
      else if (ch === "]") depthSq -= 1;
      else if (ch === "{") depthCurly += 1;
      else if (ch === "}") depthCurly -= 1;
      else if (ch === sep && depthSq === 0 && depthCurly === 0) {
        parts.push(cur);
        cur = "";
        continue;
      }
    }
    cur += ch;
  }
  if (cur.trim() !== "") parts.push(cur);
  return parts;
}
function parseValue(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (s === "true") return true;
  if (s === "false") return false;
  if (/^[+-]?\d[\d_]*$/.test(s)) return Number(s.replaceAll("_", ""));
  if (/^[+-]?\d[\d_]*\.\d[\d_]*$/.test(s)) return Number(s.replaceAll("_", ""));
  if (s.startsWith('"') && s.endsWith('"') || s.startsWith("'") && s.endsWith("'")) {
    if (s.startsWith('"')) {
      try {
        return JSON.parse(s);
      } catch {
        return s.slice(1, -1);
      }
    }
    return s.slice(1, -1);
  }
  if (s.startsWith("[") && s.endsWith("]")) {
    const inner = s.slice(1, -1).trim();
    if (!inner) return [];
    return splitTopLevel(inner, ",").map(parseValue);
  }
  if (s.startsWith("{") && s.endsWith("}")) {
    const inner = s.slice(1, -1).trim();
    const obj = {};
    if (!inner) return obj;
    for (const entry of splitTopLevel(inner, ",")) {
      const eq = entry.indexOf("=");
      if (eq > 0) {
        const k = entry.slice(0, eq).trim().replace(/^["']|["']$/g, "");
        obj[k] = parseValue(entry.slice(eq + 1));
      }
    }
    return obj;
  }
  return s;
}
function ensurePath(root, dottedKeys, isArrayTable = false) {
  let cur = root;
  for (let i = 0; i < dottedKeys.length; i += 1) {
    const k = dottedKeys[i];
    const isLast = i === dottedKeys.length - 1;
    if (isLast && isArrayTable) {
      if (!Array.isArray(cur[k])) cur[k] = [];
      const item = {};
      cur[k].push(item);
      return item;
    }
    if (Array.isArray(cur[k])) {
      cur = cur[k][cur[k].length - 1];
    } else {
      if (!cur[k] || typeof cur[k] !== "object") cur[k] = {};
      cur = cur[k];
    }
  }
  return cur;
}
function parseToml(text) {
  const root = {};
  let section = root;
  const lines = String(text || "").split(/\r?\n/);
  let i = 0;
  while (i < lines.length) {
    let line = stripComment(lines[i]).trim();
    i += 1;
    if (!line) continue;
    while (line.includes("[") && !line.startsWith("[") && (line.match(/\[/g)?.length || 0) > (line.match(/\]/g)?.length || 0) && i < lines.length) {
      line += " " + stripComment(lines[i]).trim();
      i += 1;
    }
    const arrTbl = /^\[\[([^\]]+)\]\]$/.exec(line);
    if (arrTbl) {
      const keys = arrTbl[1].split(".").map((k) => k.trim().replace(/^["']|["']$/g, ""));
      section = ensurePath(root, keys, true);
      continue;
    }
    const tbl = /^\[([^\]]+)\]$/.exec(line);
    if (tbl) {
      const keys = tbl[1].split(".").map((k) => k.trim().replace(/^["']|["']$/g, ""));
      section = ensurePath(root, keys, false);
      continue;
    }
    const eq = line.indexOf("=");
    if (eq > 0) {
      const rawKey = line.slice(0, eq).trim();
      const rawVal = line.slice(eq + 1).trim();
      const parts = rawKey.split(".").map((k) => k.trim().replace(/^["']|["']$/g, ""));
      const target = parts.length > 1 ? ensurePath(section, parts.slice(0, -1), false) : section;
      target[parts[parts.length - 1]] = parseValue(rawVal);
    }
  }
  return root;
}
function tomlVal(v) {
  if (v === null || v === void 0) return '""';
  if (typeof v === "boolean" || typeof v === "number") return String(v);
  if (typeof v === "string") return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(tomlVal).join(", ")}]`;
  if (typeof v === "object") {
    const inner = Object.entries(v).map(([k, val]) => `${k} = ${tomlVal(val)}`).join(", ");
    return `{ ${inner} }`;
  }
  return JSON.stringify(String(v));
}
function jsonToToml(obj, prefix = []) {
  const scalars = [];
  const tables = [];
  for (const [k, v] of Object.entries(obj || {})) {
    const safeKey = /^[A-Za-z0-9_-]+$/.test(k) ? k : JSON.stringify(k);
    if (v && typeof v === "object" && !Array.isArray(v)) {
      tables.push([safeKey, v]);
    } else if (Array.isArray(v) && v.length > 0 && v.every((x) => x && typeof x === "object" && !Array.isArray(x))) {
      for (const item of v) {
        const path = [...prefix, safeKey].join(".");
        tables.push([`__ARR__${path}`, item]);
      }
    } else {
      scalars.push(`${safeKey} = ${tomlVal(v)}`);
    }
  }
  const blocks = [];
  if (scalars.length) blocks.push(scalars.join("\n"));
  for (const [key, val] of tables) {
    if (key.startsWith("__ARR__")) {
      const header = `[[${key.slice(7)}]]`;
      blocks.push(`${header}
${jsonToToml(val, [])}`);
    } else {
      const nextPrefix = [...prefix, key];
      blocks.push(`[${nextPrefix.join(".")}]
${jsonToToml(val, nextPrefix)}`);
    }
  }
  return blocks.filter(Boolean).join("\n\n");
}

// src/index.mjs
var name = "toml-config-lab";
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
async function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: "prefix",
    path: "/toml-lab-api",
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, "http://127.0.0.1");
        const sub = url.pathname.slice("/toml-lab-api".length) || "/";
        if (req.method === "GET" && sub === "/read") {
          const file = url.searchParams.get("file") || "";
          if (!file.trim()) {
            sendJson(res, 400, { ok: false, error: "file parameter required" });
            return;
          }
          const raw = await readFile(resolve(file), "utf8");
          const parsed = parseToml(raw);
          sendJson(res, 200, { ok: true, raw, parsed });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "toml-config-lab: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "toml-json",
      description: "Parse a local .toml / .ini file (pyproject.toml, Cargo.toml) into formatted JSON (zero tokens)",
      input: "<file.toml>",
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? "").trim();
        if (!file) return { kind: "error", text: "Usage: /toml-json <path-to-file.toml>" };
        try {
          const parsed = parseToml(await readFile(resolve(file), "utf8"));
          return { kind: "success", text: JSON.stringify(parsed, null, 2).slice(0, 3200) };
        } catch (err) {
          return { kind: "error", text: `TOML parse error: ${err.message}` };
        }
      }
    }), "toml-config-lab: /toml-json");
  });
}
export {
  apply,
  inject,
  jsonToToml,
  name
};
//# sourceMappingURL=index.js.map

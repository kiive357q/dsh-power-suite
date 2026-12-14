// src/json-core.mjs
function sortObjectKeys(val) {
  if (Array.isArray(val)) return val.map(sortObjectKeys);
  if (val && typeof val === "object") {
    const out = {};
    for (const k of Object.keys(val).sort()) {
      out[k] = sortObjectKeys(val[k]);
    }
    return out;
  }
  return val;
}
function formatJson(raw, { indent = 2, sortKeys = false } = {}) {
  const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
  const target = sortKeys ? sortObjectKeys(parsed) : parsed;
  return JSON.stringify(target, null, indent);
}
function minifyJson(raw) {
  const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
  return JSON.stringify(parsed);
}
function collectDescendants(node, key, out) {
  if (Array.isArray(node)) {
    for (const item of node) collectDescendants(item, key, out);
  } else if (node && typeof node === "object") {
    if (Object.hasOwn(node, key)) out.push(node[key]);
    for (const v of Object.values(node)) collectDescendants(v, key, out);
  }
}
function queryJsonPath(data, expr) {
  const path = String(expr || "$").trim();
  if (!path || path === "$") return [data];
  if (!path.startsWith("$")) {
    throw new Error('JSONPath must start with "$" (e.g. $.items[*].name or $..id)');
  }
  const tokens = [];
  let i = 1;
  while (i < path.length) {
    if (path.startsWith("..", i)) {
      i += 2;
      const m = /^([A-Za-z0-9_$-]+)/.exec(path.slice(i));
      if (!m) throw new Error(`Invalid recursive segment near "${path.slice(i)}"`);
      tokens.push({ kind: "desc", key: m[1] });
      i += m[1].length;
    } else if (path[i] === ".") {
      i += 1;
      if (path[i] === "*") {
        tokens.push({ kind: "wild" });
        i += 1;
      } else {
        const m = /^([A-Za-z0-9_$-]+)/.exec(path.slice(i));
        if (!m) throw new Error(`Invalid property segment near "${path.slice(i)}"`);
        tokens.push({ kind: "prop", key: m[1] });
        i += m[1].length;
      }
    } else if (path[i] === "[") {
      const close = path.indexOf("]", i);
      if (close < 0) throw new Error('Unclosed bracket "[" in JSONPath');
      const inner = path.slice(i + 1, close).trim();
      if (inner === "*") {
        tokens.push({ kind: "wild" });
      } else if (/^-?\d+$/.test(inner)) {
        tokens.push({ kind: "index", index: Number(inner) });
      } else if (inner.startsWith('"') && inner.endsWith('"') || inner.startsWith("'") && inner.endsWith("'")) {
        tokens.push({ kind: "prop", key: inner.slice(1, -1) });
      } else {
        throw new Error(`Unsupported bracket expression "[${inner}]"`);
      }
      i = close + 1;
    } else {
      throw new Error(`Unexpected token "${path[i]}" at position ${i}`);
    }
  }
  let current = [data];
  for (const tok of tokens) {
    const next = [];
    for (const node of current) {
      if (node === null || node === void 0) continue;
      if (tok.kind === "prop") {
        if (typeof node === "object" && !Array.isArray(node) && Object.hasOwn(node, tok.key)) {
          next.push(node[tok.key]);
        }
      } else if (tok.kind === "index") {
        if (Array.isArray(node)) {
          const idx = tok.index < 0 ? node.length + tok.index : tok.index;
          if (idx >= 0 && idx < node.length) next.push(node[idx]);
        }
      } else if (tok.kind === "wild") {
        if (Array.isArray(node)) next.push(...node);
        else if (typeof node === "object") next.push(...Object.values(node));
      } else if (tok.kind === "desc") {
        collectDescendants(node, tok.key, next);
      }
    }
    current = next;
  }
  return current;
}
function toPascal(name2) {
  const clean = String(name2 || "Root").replace(/[^A-Za-z0-9]+/g, " ").trim().split(/\s+/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join("");
  return /^[A-Za-z_]/.test(clean) ? clean : `Type${clean || "Root"}`;
}
function safePropKey(key) {
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key) ? key : JSON.stringify(key);
}
function jsonToTypeScript(data, rootName = "Root") {
  const interfaces = [];
  const usedNames = /* @__PURE__ */ new Set();
  const allocName = (base) => {
    let cand = toPascal(base);
    let n = 2;
    while (usedNames.has(cand)) {
      cand = `${toPascal(base)}${n++}`;
    }
    usedNames.add(cand);
    return cand;
  };
  const infer = (val, hint) => {
    if (val === null) return "null";
    if (typeof val === "string") return "string";
    if (typeof val === "number") return "number";
    if (typeof val === "boolean") return "boolean";
    if (Array.isArray(val)) {
      if (!val.length) return "unknown[]";
      const allObjs = val.every((x) => x && typeof x === "object" && !Array.isArray(x));
      if (allObjs) {
        const merged = mergeObjectsForTs(val, `${hint}Item`);
        return `${merged}[]`;
      }
      const types = [...new Set(val.map((x) => infer(x, `${hint}Item`)))];
      return types.length === 1 ? `${types[0]}[]` : `(${types.join(" | ")})[]`;
    }
    if (typeof val === "object") {
      return mergeObjectsForTs([val], hint);
    }
    return "unknown";
  };
  const mergeObjectsForTs = (objs, hint) => {
    const ifaceName = allocName(hint);
    const keyCounts = /* @__PURE__ */ new Map();
    const keySamples = /* @__PURE__ */ new Map();
    for (const obj of objs) {
      for (const [k, v] of Object.entries(obj)) {
        keyCounts.set(k, (keyCounts.get(k) || 0) + 1);
        if (!keySamples.has(k)) keySamples.set(k, []);
        keySamples.get(k).push(v);
      }
    }
    const lines = [`export interface ${ifaceName} {`];
    for (const [k, vals] of keySamples.entries()) {
      const opt = keyCounts.get(k) < objs.length ? "?" : "";
      const nonNull = vals.filter((x) => x !== null && x !== void 0);
      const hasNull = vals.some((x) => x === null);
      let t = "unknown";
      if (nonNull.length) {
        const allSubObjs = nonNull.every((x) => x && typeof x === "object" && !Array.isArray(x));
        if (allSubObjs) {
          t = mergeObjectsForTs(nonNull, k);
        } else {
          t = [...new Set(nonNull.map((x) => infer(x, k)))].join(" | ");
        }
      }
      if (hasNull && !t.includes("null")) t = nonNull.length ? `${t} | null` : "null";
      lines.push(`  ${safePropKey(k)}${opt}: ${t};`);
    }
    lines.push("}");
    interfaces.push(lines.join("\n"));
    return ifaceName;
  };
  const rootType = infer(data, rootName);
  if (!interfaces.length) {
    return `export type ${toPascal(rootName)} = ${rootType};
`;
  }
  return interfaces.reverse().join("\n\n") + "\n";
}
function jsonToJsonSchema(data, title = "Root") {
  const build = (val) => {
    if (val === null) return { type: "null" };
    if (typeof val === "string") return { type: "string" };
    if (typeof val === "boolean") return { type: "boolean" };
    if (typeof val === "number") return { type: Number.isInteger(val) ? "integer" : "number" };
    if (Array.isArray(val)) {
      if (!val.length) return { type: "array", items: {} };
      const first = build(val[0]);
      return { type: "array", items: first };
    }
    if (typeof val === "object") {
      const properties = {};
      const required = Object.keys(val);
      for (const [k, v] of Object.entries(val)) {
        properties[k] = build(v);
      }
      return { type: "object", properties, required, additionalProperties: false };
    }
    return {};
  };
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    title,
    ...build(data)
  };
}
function yamlScalar(val) {
  if (val === null) return "null";
  if (typeof val === "boolean" || typeof val === "number") return String(val);
  const s = String(val);
  if (!s || /^[\s-?:,[\]{}#&*!|>'"%@`]|[:\n\r]|^(true|false|null|yes|no|~|\d+(\.\d+)?)$/i.test(s)) {
    return JSON.stringify(s);
  }
  return s;
}
function jsonToYaml(val, indent = 0) {
  const pad = "  ".repeat(indent);
  if (val === null || typeof val !== "object") return yamlScalar(val);
  if (Array.isArray(val)) {
    if (!val.length) return "[]";
    return val.map((item) => {
      if (item !== null && typeof item === "object") {
        const inner = jsonToYaml(item, indent + 1);
        const firstNl = inner.indexOf("\n");
        if (firstNl < 0) return `${pad}- ${inner.trim()}`;
        const lines = inner.split("\n");
        return `${pad}- ${lines[0].trim()}
${lines.slice(1).join("\n")}`;
      }
      return `${pad}- ${yamlScalar(item)}`;
    }).join("\n");
  }
  const entries = Object.entries(val);
  if (!entries.length) return "{}";
  return entries.map(([k, v]) => {
    const key = /^[A-Za-z0-9_.-]+$/.test(k) ? k : JSON.stringify(k);
    if (v !== null && typeof v === "object") {
      if (Array.isArray(v) && !v.length || !Array.isArray(v) && !Object.keys(v).length) {
        return `${pad}${key}: ${Array.isArray(v) ? "[]" : "{}"}`;
      }
      return `${pad}${key}:
${jsonToYaml(v, indent + 1)}`;
    }
    return `${pad}${key}: ${yamlScalar(v)}`;
  }).join("\n");
}

// src/index.mjs
var name = "json-schema-lab";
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
async function readJsonBody(req, maxBytes = 512 * 1024) {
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
    path: "/json-lab-api",
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, "http://127.0.0.1").pathname.slice("/json-lab-api".length) || "/";
        if (req.method === "POST" && sub === "/transform") {
          const body = await readJsonBody(req);
          const action = String(body.action || "format");
          const parsed = JSON.parse(String(body.input || ""));
          if (action === "format") {
            sendJson(res, 200, { ok: true, output: formatJson(parsed, { sortKeys: false }) });
            return;
          }
          if (action === "sort") {
            sendJson(res, 200, { ok: true, output: formatJson(parsed, { sortKeys: true }) });
            return;
          }
          if (action === "minify") {
            sendJson(res, 200, { ok: true, output: minifyJson(parsed) });
            return;
          }
          if (action === "ts") {
            sendJson(res, 200, { ok: true, output: jsonToTypeScript(parsed, String(body.rootName || "Root")) });
            return;
          }
          if (action === "schema") {
            sendJson(res, 200, { ok: true, output: JSON.stringify(jsonToJsonSchema(parsed, String(body.rootName || "Root")), null, 2) });
            return;
          }
          if (action === "yaml") {
            sendJson(res, 200, { ok: true, output: jsonToYaml(parsed) });
            return;
          }
          if (action === "query") {
            const matches = queryJsonPath(parsed, String(body.path || "$"));
            sendJson(res, 200, { ok: true, count: matches.length, output: JSON.stringify(matches, null, 2) });
            return;
          }
          sendJson(res, 400, { ok: false, error: `Unsupported action: ${action}` });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "json-schema-lab: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "json-fmt",
      description: "Pretty-print and validate a JSON string offline (zero tokens)",
      input: "<json>",
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? "").trim();
        if (!raw) return { kind: "error", text: 'Usage: /json-fmt {"a":1}' };
        try {
          return { kind: "success", text: formatJson(raw, { sortKeys: true }) };
        } catch (err) {
          return { kind: "error", text: `Invalid JSON: ${err.message}` };
        }
      }
    }), "json-schema-lab: /json-fmt");
    cmdCtx.effect(() => commands.register({
      name: "json-ts",
      description: "Infer TypeScript interfaces from a JSON payload offline (zero tokens)",
      input: "<json>",
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? "").trim();
        if (!raw) return { kind: "error", text: 'Usage: /json-ts {"id":1,"name":"demo"}' };
        try {
          return { kind: "success", text: jsonToTypeScript(JSON.parse(raw), "Payload") };
        } catch (err) {
          return { kind: "error", text: `JSON->TS error: ${err.message}` };
        }
      }
    }), "json-schema-lab: /json-ts");
    cmdCtx.effect(() => commands.register({
      name: "json-path",
      description: 'Run a JSONPath query offline: /json-path $.items[*].name {"items":[...]}',
      input: "<$.path> <json>",
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? "").trim();
        const sp = raw.indexOf(" ");
        if (sp < 0) return { kind: "error", text: 'Usage: /json-path $.items[*].id {"items":[{"id":1}]}' };
        const expr = raw.slice(0, sp).trim();
        const jsonStr = raw.slice(sp + 1).trim();
        try {
          const matches = queryJsonPath(JSON.parse(jsonStr), expr);
          return { kind: "success", text: `Matches (${matches.length}):
${JSON.stringify(matches, null, 2)}` };
        } catch (err) {
          return { kind: "error", text: `JSONPath error: ${err.message}` };
        }
      }
    }), "json-schema-lab: /json-path");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

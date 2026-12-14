// src/index.mjs
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

// src/gql-core.mjs
var BUILTIN_SCALARS = /* @__PURE__ */ new Set(["ID", "String", "Int", "Float", "Boolean"]);
function stripCommentsAndDocs(sdl) {
  let out = String(sdl ?? "").replace(/"""[\s\S]*?"""/g, " ");
  out = out.replace(/#[^\n]*/g, "");
  return out;
}
function unwrapTypeName(typeExpr) {
  return String(typeExpr ?? "").replace(/[\[\]!\s]/g, "");
}
function parseArgs(argBlock) {
  if (!argBlock || !argBlock.trim()) return [];
  const args = [];
  const re = /([A-Za-z_][A-Za-z0-9_]*)\s*:\s*([A-Za-z0-9_\[\]!]+)/g;
  let m;
  while ((m = re.exec(argBlock)) !== null) {
    args.push({ name: m[1], type: m[2], baseType: unwrapTypeName(m[2]) });
  }
  return args;
}
function parseFields(body) {
  const fields = [];
  const clean = body.replace(/@[A-Za-z_][A-Za-z0-9_]*(?:\([^)]*\))?/g, " ");
  const re = /([A-Za-z_][A-Za-z0-9_]*)\s*(?:\(([\s\S]*?)\))?\s*:\s*([A-Za-z0-9_\[\]!]+)/g;
  let m;
  while ((m = re.exec(clean)) !== null) {
    fields.push({
      name: m[1],
      args: parseArgs(m[2] ?? ""),
      returnType: m[3],
      baseReturnType: unwrapTypeName(m[3])
    });
  }
  return fields;
}
function parseGraphqlSdl(rawSdl) {
  const src = stripCommentsAndDocs(rawSdl);
  const definitions = [];
  const seenNames = /* @__PURE__ */ new Set();
  const warnings = [];
  for (const m2 of src.matchAll(/\bscalar\s+([A-Za-z_][A-Za-z0-9_]*)/g)) {
    const name2 = m2[1];
    if (seenNames.has(name2)) warnings.push(`Duplicate definition: ${name2}`);
    seenNames.add(name2);
    definitions.push({ kind: "scalar", name: name2, fields: [], values: [], members: [] });
  }
  for (const m2 of src.matchAll(/\bunion\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*([^\n{}]+)/g)) {
    const name2 = m2[1];
    const members = m2[2].split("|").map((s) => s.trim()).filter(Boolean);
    if (seenNames.has(name2)) warnings.push(`Duplicate definition: ${name2}`);
    seenNames.add(name2);
    definitions.push({ kind: "union", name: name2, fields: [], values: [], members });
  }
  const blockRe = /\b(type|input|interface|enum)\s+([A-Za-z_][A-Za-z0-9_]*)(?:\s+implements\s+([A-Za-z0-9_&\s]+))?\s*\{([\s\S]*?)\}/g;
  let m;
  while ((m = blockRe.exec(src)) !== null) {
    const [, kind, name2, implRaw, body] = m;
    if (seenNames.has(name2)) warnings.push(`Duplicate definition: ${name2}`);
    seenNames.add(name2);
    if (kind === "enum") {
      const values = body.split(/[\s,]+/).map((s) => s.trim()).filter((s) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(s));
      definitions.push({ kind, name: name2, fields: [], values, members: [] });
    } else {
      const fields = parseFields(body);
      const implementsList = implRaw ? implRaw.split("&").map((s) => s.trim()).filter(Boolean) : [];
      if (!fields.length) warnings.push(`Empty ${kind} block: ${name2}`);
      definitions.push({ kind, name: name2, implements: implementsList, fields, values: [], members: [] });
    }
  }
  const known = /* @__PURE__ */ new Set([...BUILTIN_SCALARS, ...seenNames]);
  for (const def of definitions) {
    for (const f of def.fields) {
      if (f.baseReturnType && !known.has(f.baseReturnType)) {
        warnings.push(`Unknown return type "${f.baseReturnType}" on ${def.name}.${f.name}`);
      }
      for (const a of f.args) {
        if (a.baseType && !known.has(a.baseType)) {
          warnings.push(`Unknown arg type "${a.baseType}" on ${def.name}.${f.name}(${a.name})`);
        }
      }
    }
    for (const mem of def.members) {
      if (!known.has(mem)) warnings.push(`Unknown union member "${mem}" in ${def.name}`);
    }
  }
  const byName = new Map(definitions.map((d) => [d.name, d]));
  const ops = [];
  for (const [rootType, opKind] of [["Query", "query"], ["Mutation", "mutation"], ["Subscription", "subscription"]]) {
    const def = byName.get(rootType);
    if (!def) continue;
    for (const f of def.fields) {
      ops.push({ opKind, rootType, field: f });
    }
  }
  const counts = {
    types: definitions.filter((d) => d.kind === "type").length,
    inputs: definitions.filter((d) => d.kind === "input").length,
    interfaces: definitions.filter((d) => d.kind === "interface").length,
    enums: definitions.filter((d) => d.kind === "enum").length,
    unions: definitions.filter((d) => d.kind === "union").length,
    scalars: definitions.filter((d) => d.kind === "scalar").length,
    operations: ops.length
  };
  return { definitions, operations: ops, counts, warnings };
}
function sampleScalarValue(baseType, byName) {
  if (baseType === "ID") return "id_123";
  if (baseType === "String") return "sample";
  if (baseType === "Int") return 10;
  if (baseType === "Float") return 12.5;
  if (baseType === "Boolean") return true;
  const def = byName.get(baseType);
  if (!def) return null;
  if (def.kind === "enum") return def.values[0] ?? "ENUM_VALUE";
  if (def.kind === "scalar") return "2026-01-01T00:00:00Z";
  if (def.kind === "input") {
    const obj = {};
    for (const f of def.fields) {
      obj[f.name] = f.returnType.startsWith("[") ? [sampleScalarValue(f.baseReturnType, byName)] : sampleScalarValue(f.baseReturnType, byName);
    }
    return obj;
  }
  return null;
}
function buildSelection(typeName, byName, depth, maxDepth, visited) {
  const def = byName.get(typeName);
  if (!def || def.kind !== "type" && def.kind !== "interface") return "";
  if (depth >= maxDepth || visited.has(typeName)) return "";
  const nextVisited = new Set(visited);
  nextVisited.add(typeName);
  const indent = "  ".repeat(depth + 2);
  const lines = [];
  for (const f of def.fields) {
    const target = byName.get(f.baseReturnType);
    if (target && (target.kind === "type" || target.kind === "interface")) {
      const sub = buildSelection(target.name, byName, depth + 1, maxDepth, nextVisited);
      if (sub) lines.push(`${indent}${f.name} {
${sub}
${indent}}`);
    } else {
      lines.push(`${indent}${f.name}`);
    }
  }
  return lines.join("\n");
}
function generateOperationSkeleton(parsed, opIndex = 0, maxDepth = 2) {
  const op = parsed.operations[opIndex];
  if (!op) return { query: "", variables: {} };
  const byName = new Map(parsed.definitions.map((d) => [d.name, d]));
  const f = op.field;
  const opName = f.name.charAt(0).toUpperCase() + f.name.slice(1);
  const varDefs = f.args.length ? `(${f.args.map((a) => `$${a.name}: ${a.type}`).join(", ")})` : "";
  const callArgs = f.args.length ? `(${f.args.map((a) => `${a.name}: $${a.name}`).join(", ")})` : "";
  const selection = buildSelection(f.baseReturnType, byName, 0, maxDepth, /* @__PURE__ */ new Set());
  const body = selection ? `${f.name}${callArgs} {
${selection}
  }` : `${f.name}${callArgs}`;
  const query = `${op.opKind} ${opName}${varDefs} {
  ${body}
}`;
  const variables = {};
  for (const a of f.args) {
    variables[a.name] = a.type.startsWith("[") ? [sampleScalarValue(a.baseType, byName)] : sampleScalarValue(a.baseType, byName);
  }
  return { query, variables };
}

// src/index.mjs
var name = "graphql-schema-lab";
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
    path: "/gql-lab-api",
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, "http://127.0.0.1");
        const sub = url.pathname.slice("/gql-lab-api".length) || "/";
        if (req.method === "POST" && sub === "/parse") {
          const body = await readJsonBody(req);
          const parsed = parseGraphqlSdl(body.sdl ?? "");
          const sample = parsed.operations.length ? generateOperationSkeleton(parsed, 0) : null;
          sendJson(res, 200, { ok: true, parsed, sample });
          return;
        }
        if (req.method === "GET" && sub === "/read") {
          const file = url.searchParams.get("file");
          if (!file) {
            sendJson(res, 400, { ok: false, error: "Missing ?file=" });
            return;
          }
          const sdl = await readFile(resolve(file), "utf8");
          const parsed = parseGraphqlSdl(sdl);
          sendJson(res, 200, { ok: true, file: resolve(file), sdl, parsed });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "graphql-schema-lab: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "gql-types",
      description: "Inspect a local GraphQL SDL schema (.graphql/.gql) for types, operations & lint issues (zero tokens)",
      input: "<schema.graphql>",
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? "").trim();
        if (!file) return { kind: "error", text: "Usage: /gql-types <schema.graphql>" };
        try {
          const sdl = await readFile(resolve(file), "utf8");
          const p = parseGraphqlSdl(sdl);
          const lines = [
            `GraphQL Schema Summary: types=${p.counts.types}, inputs=${p.counts.inputs}, enums=${p.counts.enums}, interfaces=${p.counts.interfaces}, unions=${p.counts.unions}, ops=${p.counts.operations}`
          ];
          if (p.operations.length) {
            lines.push("Operations:");
            for (const op of p.operations.slice(0, 20)) {
              const args = op.field.args.map((a) => `${a.name}: ${a.type}`).join(", ");
              lines.push(`  [${op.opKind}] ${op.field.name}(${args}): ${op.field.returnType}`);
            }
          }
          if (p.warnings.length) {
            lines.push(`Warnings (${p.warnings.length}):`);
            for (const w of p.warnings.slice(0, 10)) lines.push(`  ! ${w}`);
          }
          return { kind: "success", text: lines.join("\n") };
        } catch (err) {
          return { kind: "error", text: `GraphQL parse error: ${err.message}` };
        }
      }
    }), "graphql-schema-lab: /gql-types");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

// src/index.mjs
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

// src/proto-core.mjs
var PROTO_TO_TS = {
  double: "number",
  float: "number",
  int32: "number",
  uint32: "number",
  sint32: "number",
  fixed32: "number",
  sfixed32: "number",
  int64: "string",
  uint64: "string",
  sint64: "string",
  fixed64: "string",
  sfixed64: "string",
  bool: "boolean",
  string: "string",
  bytes: "Uint8Array"
};
function stripComments(src) {
  return String(src ?? "").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\/\/[^\n]*/g, "");
}
function parseProtoSchema(rawSource) {
  const src = stripComments(rawSource);
  const syntax = (src.match(/\bsyntax\s*=\s*["']([^"']+)["']\s*;/) || [])[1] || "proto2";
  const pkg = (src.match(/\bpackage\s+([A-Za-z0-9_.]+)\s*;/) || [])[1] || "";
  const messages = [];
  const enums = [];
  const services = [];
  const warnings = [];
  for (const m of src.matchAll(/\bmessage\s+([A-Za-z_][A-Za-z0-9_]*)\s*\{([^{}]*)\}/g)) {
    const [, name2, body] = m;
    const fields = [];
    const seenTags = /* @__PURE__ */ new Set();
    const seenNames = /* @__PURE__ */ new Set();
    for (const stmt of body.split(";")) {
      const s = stmt.trim();
      if (!s || s.startsWith("reserved ") || s.startsWith("option ")) continue;
      const mapMatch = /^map<\s*([A-Za-z0-9_]+)\s*,\s*([A-Za-z0-9_.]+)\s*>\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(\d+)/.exec(s);
      if (mapMatch) {
        const tag2 = Number(mapMatch[4]);
        fields.push({ name: mapMatch[3], type: `map<${mapMatch[1]},${mapMatch[2]}>`, keyType: mapMatch[1], valType: mapMatch[2], repeated: false, optional: false, isMap: true, tag: tag2 });
        if (seenTags.has(tag2)) warnings.push(`${name2}: duplicate field number ${tag2}`);
        seenTags.add(tag2);
        if (seenNames.has(mapMatch[3])) warnings.push(`${name2}: duplicate field name "${mapMatch[3]}"`);
        seenNames.add(mapMatch[3]);
        continue;
      }
      const fMatch = /^(?:(repeated|optional|required)\s+)?([A-Za-z_][A-Za-z0-9_.]*)\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(\d+)/.exec(s);
      if (!fMatch) continue;
      const [, mod, type, fName, tagStr] = fMatch;
      const tag = Number(tagStr);
      if (tag <= 0 || tag > 536870911) warnings.push(`${name2}.${fName}: field tag ${tag} out of valid range (1..536870911)`);
      if (tag >= 19e3 && tag <= 19999) warnings.push(`${name2}.${fName}: field tag ${tag} is reserved by Protobuf implementation (19000-19999)`);
      if (seenTags.has(tag)) warnings.push(`${name2}: duplicate field number ${tag}`);
      seenTags.add(tag);
      if (seenNames.has(fName)) warnings.push(`${name2}: duplicate field name "${fName}"`);
      seenNames.add(fName);
      fields.push({
        name: fName,
        type,
        repeated: mod === "repeated",
        optional: mod === "optional",
        isMap: false,
        tag
      });
    }
    messages.push({ name: name2, fields });
  }
  for (const m of src.matchAll(/\benum\s+([A-Za-z_][A-Za-z0-9_]*)\s*\{([^{}]*)\}/g)) {
    const [, name2, body] = m;
    const values = [];
    for (const stmt of body.split(";")) {
      const vm = /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(-?\d+)/.exec(stmt.trim());
      if (vm) values.push({ name: vm[1], number: Number(vm[2]) });
    }
    if (syntax === "proto3" && values.length && values[0].number !== 0) {
      warnings.push(`Enum ${name2}: proto3 requires first enum value to be 0 (got ${values[0].number})`);
    }
    enums.push({ name: name2, values });
  }
  for (const m of src.matchAll(/\bservice\s+([A-Za-z_][A-Za-z0-9_]*)\s*\{([^{}]*)\}/g)) {
    const [, name2, body] = m;
    const rpcs = [];
    const rpcRe = /\brpc\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(\s*(stream\s+)?([A-Za-z0-9_.]+)\s*\)\s*returns\s*\(\s*(stream\s+)?([A-Za-z0-9_.]+)\s*\)/g;
    let rm;
    while ((rm = rpcRe.exec(body)) !== null) {
      rpcs.push({
        name: rm[1],
        reqStream: Boolean(rm[2]),
        reqType: rm[3],
        resStream: Boolean(rm[4]),
        resType: rm[5]
      });
    }
    services.push({ name: name2, rpcs });
  }
  return { syntax, package: pkg, messages, enums, services, warnings };
}
function mapType(protoType) {
  return PROTO_TO_TS[protoType] || protoType;
}
function emitTypeScriptFromProto(parsed) {
  const blocks = [];
  for (const en of parsed.enums) {
    const union = en.values.map((v) => JSON.stringify(v.name)).join(" | ") || "never";
    blocks.push(`export type ${en.name} = ${union};`);
  }
  for (const msg of parsed.messages) {
    const lines = [`export interface ${msg.name} {`];
    for (const f of msg.fields) {
      let tsType;
      if (f.isMap) tsType = `Record<${mapType(f.keyType)}, ${mapType(f.valType)}>`;
      else tsType = mapType(f.type) + (f.repeated ? "[]" : "");
      lines.push(`  ${f.name}${f.optional ? "?" : ""}: ${tsType};`);
    }
    lines.push("}");
    blocks.push(lines.join("\n"));
  }
  return blocks.join("\n\n");
}

// src/index.mjs
var name = "protobuf-schema-lab";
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
    path: "/proto-lab-api",
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, "http://127.0.0.1").pathname.slice("/proto-lab-api".length) || "/";
        if (req.method === "POST" && sub === "/parse") {
          const body = await readJsonBody(req);
          const parsed = parseProtoSchema(body.proto ?? "");
          sendJson(res, 200, { ok: true, parsed, typescript: emitTypeScriptFromProto(parsed) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "protobuf-schema-lab: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "proto-inspect",
      description: "Inspect a local .proto schema for messages, gRPC RPCs, tag collisions & TypeScript interfaces (zero tokens)",
      input: "<schema.proto>",
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? "").trim();
        if (!file) return { kind: "error", text: "Usage: /proto-inspect <schema.proto>" };
        try {
          const src = await readFile(resolve(file), "utf8");
          const p = parseProtoSchema(src);
          const rpcCount = p.services.reduce((a, s) => a + s.rpcs.length, 0);
          const lines = [
            `Protobuf (${p.syntax}${p.package ? `, pkg=${p.package}` : ""}): ${p.messages.length} message(s), ${p.enums.length} enum(s), ${p.services.length} service(s) (${rpcCount} RPCs)`
          ];
          if (p.warnings.length) {
            lines.push(`Warnings (${p.warnings.length}):`, ...p.warnings.slice(0, 10).map((w) => `  ! ${w}`));
          }
          lines.push("TypeScript:", emitTypeScriptFromProto(p).slice(0, 2200));
          return { kind: p.warnings.length ? "error" : "success", text: lines.join("\n") };
        } catch (err) {
          return { kind: "error", text: `Proto parse error: ${err.message}` };
        }
      }
    }), "protobuf-schema-lab: /proto-inspect");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

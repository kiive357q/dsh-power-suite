// Offline Protocol Buffers (.proto) parser, linter & TypeScript interface emitter

const PROTO_TO_TS = {
  double: 'number',
  float: 'number',
  int32: 'number',
  uint32: 'number',
  sint32: 'number',
  fixed32: 'number',
  sfixed32: 'number',
  int64: 'string',
  uint64: 'string',
  sint64: 'string',
  fixed64: 'string',
  sfixed64: 'string',
  bool: 'boolean',
  string: 'string',
  bytes: 'Uint8Array',
};

function stripComments(src) {
  return String(src ?? '')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/[^\n]*/g, '');
}

export function parseProtoSchema(rawSource) {
  const src = stripComments(rawSource);
  const syntax = (src.match(/\bsyntax\s*=\s*["']([^"']+)["']\s*;/) || [])[1] || 'proto2';
  const pkg = (src.match(/\bpackage\s+([A-Za-z0-9_.]+)\s*;/) || [])[1] || '';

  const messages = [];
  const enums = [];
  const services = [];
  const warnings = [];

  for (const m of src.matchAll(/\bmessage\s+([A-Za-z_][A-Za-z0-9_]*)\s*\{([^{}]*)\}/g)) {
    const [, name, body] = m;
    const fields = [];
    const seenTags = new Set();
    const seenNames = new Set();

    for (const stmt of body.split(';')) {
      const s = stmt.trim();
      if (!s || s.startsWith('reserved ') || s.startsWith('option ')) continue;

      const mapMatch = /^map<\s*([A-Za-z0-9_]+)\s*,\s*([A-Za-z0-9_.]+)\s*>\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(\d+)/.exec(s);
      if (mapMatch) {
        const tag = Number(mapMatch[4]);
        fields.push({ name: mapMatch[3], type: `map<${mapMatch[1]},${mapMatch[2]}>`, keyType: mapMatch[1], valType: mapMatch[2], repeated: false, optional: false, isMap: true, tag });
        if (seenTags.has(tag)) warnings.push(`${name}: duplicate field number ${tag}`);
        seenTags.add(tag);
        if (seenNames.has(mapMatch[3])) warnings.push(`${name}: duplicate field name "${mapMatch[3]}"`);
        seenNames.add(mapMatch[3]);
        continue;
      }

      const fMatch = /^(?:(repeated|optional|required)\s+)?([A-Za-z_][A-Za-z0-9_.]*)\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(\d+)/.exec(s);
      if (!fMatch) continue;
      const [, mod, type, fName, tagStr] = fMatch;
      const tag = Number(tagStr);
      if (tag <= 0 || tag > 536870911) warnings.push(`${name}.${fName}: field tag ${tag} out of valid range (1..536870911)`);
      if (tag >= 19000 && tag <= 19999) warnings.push(`${name}.${fName}: field tag ${tag} is reserved by Protobuf implementation (19000-19999)`);
      if (seenTags.has(tag)) warnings.push(`${name}: duplicate field number ${tag}`);
      seenTags.add(tag);
      if (seenNames.has(fName)) warnings.push(`${name}: duplicate field name "${fName}"`);
      seenNames.add(fName);

      fields.push({
        name: fName,
        type,
        repeated: mod === 'repeated',
        optional: mod === 'optional',
        isMap: false,
        tag,
      });
    }
    messages.push({ name, fields });
  }

  for (const m of src.matchAll(/\benum\s+([A-Za-z_][A-Za-z0-9_]*)\s*\{([^{}]*)\}/g)) {
    const [, name, body] = m;
    const values = [];
    for (const stmt of body.split(';')) {
      const vm = /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(-?\d+)/.exec(stmt.trim());
      if (vm) values.push({ name: vm[1], number: Number(vm[2]) });
    }
    if (syntax === 'proto3' && values.length && values[0].number !== 0) {
      warnings.push(`Enum ${name}: proto3 requires first enum value to be 0 (got ${values[0].number})`);
    }
    enums.push({ name, values });
  }

  for (const m of src.matchAll(/\bservice\s+([A-Za-z_][A-Za-z0-9_]*)\s*\{([^{}]*)\}/g)) {
    const [, name, body] = m;
    const rpcs = [];
    const rpcRe = /\brpc\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(\s*(stream\s+)?([A-Za-z0-9_.]+)\s*\)\s*returns\s*\(\s*(stream\s+)?([A-Za-z0-9_.]+)\s*\)/g;
    let rm;
    while ((rm = rpcRe.exec(body)) !== null) {
      rpcs.push({
        name: rm[1],
        reqStream: Boolean(rm[2]),
        reqType: rm[3],
        resStream: Boolean(rm[4]),
        resType: rm[5],
      });
    }
    services.push({ name, rpcs });
  }

  return { syntax, package: pkg, messages, enums, services, warnings };
}

function mapType(protoType) {
  return PROTO_TO_TS[protoType] || protoType;
}

export function emitTypeScriptFromProto(parsed) {
  const blocks = [];
  for (const en of parsed.enums) {
    const union = en.values.map((v) => JSON.stringify(v.name)).join(' | ') || 'never';
    blocks.push(`export type ${en.name} = ${union};`);
  }
  for (const msg of parsed.messages) {
    const lines = [`export interface ${msg.name} {`];
    for (const f of msg.fields) {
      let tsType;
      if (f.isMap) tsType = `Record<${mapType(f.keyType)}, ${mapType(f.valType)}>`;
      else tsType = mapType(f.type) + (f.repeated ? '[]' : '');
      lines.push(`  ${f.name}${f.optional ? '?' : ''}: ${tsType};`);
    }
    lines.push('}');
    blocks.push(lines.join('\n'));
  }
  return blocks.join('\n\n');
}

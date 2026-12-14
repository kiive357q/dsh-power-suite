// Offline zero-dependency GraphQL SDL parser, linter & operation skeleton generator

const BUILTIN_SCALARS = new Set(['ID', 'String', 'Int', 'Float', 'Boolean']);

function stripCommentsAndDocs(sdl) {
  let out = String(sdl ?? '').replace(/"""[\s\S]*?"""/g, ' ');
  out = out.replace(/#[^\n]*/g, '');
  return out;
}

function unwrapTypeName(typeExpr) {
  return String(typeExpr ?? '').replace(/[\[\]!\s]/g, '');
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
  const clean = body.replace(/@[A-Za-z_][A-Za-z0-9_]*(?:\([^)]*\))?/g, ' ');
  const re = /([A-Za-z_][A-Za-z0-9_]*)\s*(?:\(([\s\S]*?)\))?\s*:\s*([A-Za-z0-9_\[\]!]+)/g;
  let m;
  while ((m = re.exec(clean)) !== null) {
    fields.push({
      name: m[1],
      args: parseArgs(m[2] ?? ''),
      returnType: m[3],
      baseReturnType: unwrapTypeName(m[3]),
    });
  }
  return fields;
}

export function parseGraphqlSdl(rawSdl) {
  const src = stripCommentsAndDocs(rawSdl);
  const definitions = [];
  const seenNames = new Set();
  const warnings = [];

  // Scalars
  for (const m of src.matchAll(/\bscalar\s+([A-Za-z_][A-Za-z0-9_]*)/g)) {
    const name = m[1];
    if (seenNames.has(name)) warnings.push(`Duplicate definition: ${name}`);
    seenNames.add(name);
    definitions.push({ kind: 'scalar', name, fields: [], values: [], members: [] });
  }

  // Unions
  for (const m of src.matchAll(/\bunion\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*([^\n{}]+)/g)) {
    const name = m[1];
    const members = m[2].split('|').map((s) => s.trim()).filter(Boolean);
    if (seenNames.has(name)) warnings.push(`Duplicate definition: ${name}`);
    seenNames.add(name);
    definitions.push({ kind: 'union', name, fields: [], values: [], members });
  }

  // Block definitions: type, input, interface, enum
  const blockRe = /\b(type|input|interface|enum)\s+([A-Za-z_][A-Za-z0-9_]*)(?:\s+implements\s+([A-Za-z0-9_&\s]+))?\s*\{([\s\S]*?)\}/g;
  let m;
  while ((m = blockRe.exec(src)) !== null) {
    const [, kind, name, implRaw, body] = m;
    if (seenNames.has(name)) warnings.push(`Duplicate definition: ${name}`);
    seenNames.add(name);

    if (kind === 'enum') {
      const values = body.split(/[\s,]+/).map((s) => s.trim()).filter((s) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(s));
      definitions.push({ kind, name, fields: [], values, members: [] });
    } else {
      const fields = parseFields(body);
      const implementsList = implRaw ? implRaw.split('&').map((s) => s.trim()).filter(Boolean) : [];
      if (!fields.length) warnings.push(`Empty ${kind} block: ${name}`);
      definitions.push({ kind, name, implements: implementsList, fields, values: [], members: [] });
    }
  }

  // Lint unknown type references
  const known = new Set([...BUILTIN_SCALARS, ...seenNames]);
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
  for (const [rootType, opKind] of [['Query', 'query'], ['Mutation', 'mutation'], ['Subscription', 'subscription']]) {
    const def = byName.get(rootType);
    if (!def) continue;
    for (const f of def.fields) {
      ops.push({ opKind, rootType, field: f });
    }
  }

  const counts = {
    types: definitions.filter((d) => d.kind === 'type').length,
    inputs: definitions.filter((d) => d.kind === 'input').length,
    interfaces: definitions.filter((d) => d.kind === 'interface').length,
    enums: definitions.filter((d) => d.kind === 'enum').length,
    unions: definitions.filter((d) => d.kind === 'union').length,
    scalars: definitions.filter((d) => d.kind === 'scalar').length,
    operations: ops.length,
  };

  return { definitions, operations: ops, counts, warnings };
}

function sampleScalarValue(baseType, byName) {
  if (baseType === 'ID') return 'id_123';
  if (baseType === 'String') return 'sample';
  if (baseType === 'Int') return 10;
  if (baseType === 'Float') return 12.5;
  if (baseType === 'Boolean') return true;
  const def = byName.get(baseType);
  if (!def) return null;
  if (def.kind === 'enum') return def.values[0] ?? 'ENUM_VALUE';
  if (def.kind === 'scalar') return '2026-01-01T00:00:00Z';
  if (def.kind === 'input') {
    const obj = {};
    for (const f of def.fields) {
      obj[f.name] = f.returnType.startsWith('[') ? [sampleScalarValue(f.baseReturnType, byName)] : sampleScalarValue(f.baseReturnType, byName);
    }
    return obj;
  }
  return null;
}

function buildSelection(typeName, byName, depth, maxDepth, visited) {
  const def = byName.get(typeName);
  if (!def || (def.kind !== 'type' && def.kind !== 'interface')) return '';
  if (depth >= maxDepth || visited.has(typeName)) return '';
  const nextVisited = new Set(visited);
  nextVisited.add(typeName);
  const indent = '  '.repeat(depth + 2);
  const lines = [];
  for (const f of def.fields) {
    const target = byName.get(f.baseReturnType);
    if (target && (target.kind === 'type' || target.kind === 'interface')) {
      const sub = buildSelection(target.name, byName, depth + 1, maxDepth, nextVisited);
      if (sub) lines.push(`${indent}${f.name} {\n${sub}\n${indent}}`);
    } else {
      lines.push(`${indent}${f.name}`);
    }
  }
  return lines.join('\n');
}

export function generateOperationSkeleton(parsed, opIndex = 0, maxDepth = 2) {
  const op = parsed.operations[opIndex];
  if (!op) return { query: '', variables: {} };
  const byName = new Map(parsed.definitions.map((d) => [d.name, d]));
  const f = op.field;
  const opName = f.name.charAt(0).toUpperCase() + f.name.slice(1);
  const varDefs = f.args.length ? `(${f.args.map((a) => `$${a.name}: ${a.type}`).join(', ')})` : '';
  const callArgs = f.args.length ? `(${f.args.map((a) => `${a.name}: $${a.name}`).join(', ')})` : '';
  const selection = buildSelection(f.baseReturnType, byName, 0, maxDepth, new Set());
  const body = selection ? `${f.name}${callArgs} {\n${selection}\n  }` : `${f.name}${callArgs}`;
  const query = `${op.opKind} ${opName}${varDefs} {\n  ${body}\n}`;

  const variables = {};
  for (const a of f.args) {
    variables[a.name] = a.type.startsWith('[')
      ? [sampleScalarValue(a.baseType, byName)]
      : sampleScalarValue(a.baseType, byName);
  }
  return { query, variables };
}

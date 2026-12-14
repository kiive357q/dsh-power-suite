/**
 * Pure zero-dependency JSON formatter, safe JSONPath evaluator, TypeScript interface inferrer,
 * JSON Schema (Draft 2020-12) generator, and YAML serializer (browser + Node safe).
 */

export function sortObjectKeys(val) {
  if (Array.isArray(val)) return val.map(sortObjectKeys);
  if (val && typeof val === 'object') {
    const out = {};
    for (const k of Object.keys(val).sort()) {
      out[k] = sortObjectKeys(val[k]);
    }
    return out;
  }
  return val;
}

export function formatJson(raw, { indent = 2, sortKeys = false } = {}) {
  const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
  const target = sortKeys ? sortObjectKeys(parsed) : parsed;
  return JSON.stringify(target, null, indent);
}

export function minifyJson(raw) {
  const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
  return JSON.stringify(parsed);
}

function collectDescendants(node, key, out) {
  if (Array.isArray(node)) {
    for (const item of node) collectDescendants(item, key, out);
  } else if (node && typeof node === 'object') {
    if (Object.hasOwn(node, key)) out.push(node[key]);
    for (const v of Object.values(node)) collectDescendants(v, key, out);
  }
}

export function queryJsonPath(data, expr) {
  const path = String(expr || '$').trim();
  if (!path || path === '$') return [data];
  if (!path.startsWith('$')) {
    throw new Error('JSONPath must start with "$" (e.g. $.items[*].name or $..id)');
  }

  // Tokenize segments: ..key, .key, [*], [0], ['key'], ["key"]
  const tokens = [];
  let i = 1;
  while (i < path.length) {
    if (path.startsWith('..', i)) {
      i += 2;
      const m = /^([A-Za-z0-9_$-]+)/.exec(path.slice(i));
      if (!m) throw new Error(`Invalid recursive segment near "${path.slice(i)}"`);
      tokens.push({ kind: 'desc', key: m[1] });
      i += m[1].length;
    } else if (path[i] === '.') {
      i += 1;
      if (path[i] === '*') {
        tokens.push({ kind: 'wild' });
        i += 1;
      } else {
        const m = /^([A-Za-z0-9_$-]+)/.exec(path.slice(i));
        if (!m) throw new Error(`Invalid property segment near "${path.slice(i)}"`);
        tokens.push({ kind: 'prop', key: m[1] });
        i += m[1].length;
      }
    } else if (path[i] === '[') {
      const close = path.indexOf(']', i);
      if (close < 0) throw new Error('Unclosed bracket "[" in JSONPath');
      const inner = path.slice(i + 1, close).trim();
      if (inner === '*') {
        tokens.push({ kind: 'wild' });
      } else if (/^-?\d+$/.test(inner)) {
        tokens.push({ kind: 'index', index: Number(inner) });
      } else if ((inner.startsWith('"') && inner.endsWith('"')) || (inner.startsWith("'") && inner.endsWith("'"))) {
        tokens.push({ kind: 'prop', key: inner.slice(1, -1) });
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
      if (node === null || node === undefined) continue;
      if (tok.kind === 'prop') {
        if (typeof node === 'object' && !Array.isArray(node) && Object.hasOwn(node, tok.key)) {
          next.push(node[tok.key]);
        }
      } else if (tok.kind === 'index') {
        if (Array.isArray(node)) {
          const idx = tok.index < 0 ? node.length + tok.index : tok.index;
          if (idx >= 0 && idx < node.length) next.push(node[idx]);
        }
      } else if (tok.kind === 'wild') {
        if (Array.isArray(node)) next.push(...node);
        else if (typeof node === 'object') next.push(...Object.values(node));
      } else if (tok.kind === 'desc') {
        collectDescendants(node, tok.key, next);
      }
    }
    current = next;
  }
  return current;
}

function toPascal(name) {
  const clean = String(name || 'Root')
    .replace(/[^A-Za-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('');
  return /^[A-Za-z_]/.test(clean) ? clean : `Type${clean || 'Root'}`;
}

function safePropKey(key) {
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key) ? key : JSON.stringify(key);
}

export function jsonToTypeScript(data, rootName = 'Root') {
  const interfaces = [];
  const usedNames = new Set();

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
    if (val === null) return 'null';
    if (typeof val === 'string') return 'string';
    if (typeof val === 'number') return 'number';
    if (typeof val === 'boolean') return 'boolean';
    if (Array.isArray(val)) {
      if (!val.length) return 'unknown[]';
      const allObjs = val.every((x) => x && typeof x === 'object' && !Array.isArray(x));
      if (allObjs) {
        const merged = mergeObjectsForTs(val, `${hint}Item`);
        return `${merged}[]`;
      }
      const types = [...new Set(val.map((x) => infer(x, `${hint}Item`)))];
      return types.length === 1 ? `${types[0]}[]` : `(${types.join(' | ')})[]`;
    }
    if (typeof val === 'object') {
      return mergeObjectsForTs([val], hint);
    }
    return 'unknown';
  };

  const mergeObjectsForTs = (objs, hint) => {
    const ifaceName = allocName(hint);
    const keyCounts = new Map();
    const keySamples = new Map();
    for (const obj of objs) {
      for (const [k, v] of Object.entries(obj)) {
        keyCounts.set(k, (keyCounts.get(k) || 0) + 1);
        if (!keySamples.has(k)) keySamples.set(k, []);
        keySamples.get(k).push(v);
      }
    }
    const lines = [`export interface ${ifaceName} {`];
    for (const [k, vals] of keySamples.entries()) {
      const opt = keyCounts.get(k) < objs.length ? '?' : '';
      const nonNull = vals.filter((x) => x !== null && x !== undefined);
      const hasNull = vals.some((x) => x === null);
      let t = 'unknown';
      if (nonNull.length) {
        const allSubObjs = nonNull.every((x) => x && typeof x === 'object' && !Array.isArray(x));
        if (allSubObjs) {
          t = mergeObjectsForTs(nonNull, k);
        } else {
          t = [...new Set(nonNull.map((x) => infer(x, k)))].join(' | ');
        }
      }
      if (hasNull && !t.includes('null')) t = nonNull.length ? `${t} | null` : 'null';
      lines.push(`  ${safePropKey(k)}${opt}: ${t};`);
    }
    lines.push('}');
    interfaces.push(lines.join('\n'));
    return ifaceName;
  };

  const rootType = infer(data, rootName);
  if (!interfaces.length) {
    return `export type ${toPascal(rootName)} = ${rootType};\n`;
  }
  return interfaces.reverse().join('\n\n') + '\n';
}

export function jsonToJsonSchema(data, title = 'Root') {
  const build = (val) => {
    if (val === null) return { type: 'null' };
    if (typeof val === 'string') return { type: 'string' };
    if (typeof val === 'boolean') return { type: 'boolean' };
    if (typeof val === 'number') return { type: Number.isInteger(val) ? 'integer' : 'number' };
    if (Array.isArray(val)) {
      if (!val.length) return { type: 'array', items: {} };
      const first = build(val[0]);
      return { type: 'array', items: first };
    }
    if (typeof val === 'object') {
      const properties = {};
      const required = Object.keys(val);
      for (const [k, v] of Object.entries(val)) {
        properties[k] = build(v);
      }
      return { type: 'object', properties, required, additionalProperties: false };
    }
    return {};
  };
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title,
    ...build(data),
  };
}

function yamlScalar(val) {
  if (val === null) return 'null';
  if (typeof val === 'boolean' || typeof val === 'number') return String(val);
  const s = String(val);
  if (!s || /^[\s-?:,[\]{}#&*!|>'"%@`]|[:\n\r]|^(true|false|null|yes|no|~|\d+(\.\d+)?)$/i.test(s)) {
    return JSON.stringify(s);
  }
  return s;
}

export function jsonToYaml(val, indent = 0) {
  const pad = '  '.repeat(indent);
  if (val === null || typeof val !== 'object') return yamlScalar(val);
  if (Array.isArray(val)) {
    if (!val.length) return '[]';
    return val.map((item) => {
      if (item !== null && typeof item === 'object') {
        const inner = jsonToYaml(item, indent + 1);
        const firstNl = inner.indexOf('\n');
        if (firstNl < 0) return `${pad}- ${inner.trim()}`;
        const lines = inner.split('\n');
        return `${pad}- ${lines[0].trim()}\n${lines.slice(1).join('\n')}`;
      }
      return `${pad}- ${yamlScalar(item)}`;
    }).join('\n');
  }
  const entries = Object.entries(val);
  if (!entries.length) return '{}';
  return entries.map(([k, v]) => {
    const key = /^[A-Za-z0-9_.-]+$/.test(k) ? k : JSON.stringify(k);
    if (v !== null && typeof v === 'object') {
      if ((Array.isArray(v) && !v.length) || (!Array.isArray(v) && !Object.keys(v).length)) {
        return `${pad}${key}: ${Array.isArray(v) ? '[]' : '{}'}`;
      }
      return `${pad}${key}:\n${jsonToYaml(v, indent + 1)}`;
    }
    return `${pad}${key}: ${yamlScalar(v)}`;
  }).join('\n');
}

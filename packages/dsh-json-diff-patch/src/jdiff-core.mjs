/**
 * Pure semantic JSON deep diff & RFC 6902 JSON Patch generator + applier (browser + Node safe).
 */

function escapePointer(token) {
  return String(token).replaceAll('~', '~0').replaceAll('/', '~1');
}

function unescapePointer(token) {
  return String(token).replaceAll('~1', '/').replaceAll('~0', '~');
}

function isPlainObj(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

export function diffJson(left, right, basePath = '') {
  const ops = [];

  if (Object.is(left, right)) return ops;
  if (Array.isArray(left) && Array.isArray(right)) {
    const minLen = Math.min(left.length, right.length);
    for (let i = 0; i < minLen; i += 1) {
      ops.push(...diffJson(left[i], right[i], `${basePath}/${i}`));
    }
    if (right.length > left.length) {
      for (let i = left.length; i < right.length; i += 1) {
        ops.push({ op: 'add', path: `${basePath}/${i}`, value: right[i] });
      }
    } else if (left.length > right.length) {
      for (let i = left.length - 1; i >= right.length; i -= 1) {
        ops.push({ op: 'remove', path: `${basePath}/${i}`, oldValue: left[i] });
      }
    }
    return ops;
  }

  if (isPlainObj(left) && isPlainObj(right)) {
    const keys = [...new Set([...Object.keys(left), ...Object.keys(right)])].sort();
    for (const k of keys) {
      const p = `${basePath}/${escapePointer(k)}`;
      const inL = Object.hasOwn(left, k);
      const inR = Object.hasOwn(right, k);
      if (!inL && inR) {
        ops.push({ op: 'add', path: p, value: right[k] });
      } else if (inL && !inR) {
        ops.push({ op: 'remove', path: p, oldValue: left[k] });
      } else {
        ops.push(...diffJson(left[k], right[k], p));
      }
    }
    return ops;
  }

  ops.push({ op: 'replace', path: basePath || '/', oldValue: left, value: right });
  return ops;
}

export function toRfc6902Patch(ops) {
  return (Array.isArray(ops) ? ops : []).map(({ op, path, value }) => (op === 'remove' ? { op, path } : { op, path, value }));
}

export function applyJsonPatch(target, patch) {
  let root = structuredClone(target);
  for (const step of patch) {
    if (step.path === '/' || step.path === '') {
      if (step.op === 'replace' || step.op === 'add') root = structuredClone(step.value);
      continue;
    }
    const segs = step.path.split('/').slice(1).map(unescapePointer);
    let cur = root;
    for (let i = 0; i < segs.length - 1; i += 1) {
      cur = cur[segs[i]];
    }
    const last = segs[segs.length - 1];
    if (Array.isArray(cur)) {
      const idx = last === '-' ? cur.length : Number(last);
      if (step.op === 'add') cur.splice(idx, 0, structuredClone(step.value));
      else if (step.op === 'remove') cur.splice(idx, 1);
      else if (step.op === 'replace') cur[idx] = structuredClone(step.value);
    } else if (cur && typeof cur === 'object') {
      if (step.op === 'remove') delete cur[last];
      else cur[last] = structuredClone(step.value);
    }
  }
  return root;
}

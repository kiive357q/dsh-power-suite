// Offline LLM context token compactor: JSON -> Schema-Once TOON/TSV & Null-Pruned JSON

function approxTokens(str) {
  return Math.max(1, Math.ceil(String(str ?? '').length / 3.6));
}

export function pruneEmptyJson(val) {
  if (Array.isArray(val)) return val.map(pruneEmptyJson);
  if (val && typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      if (v === null || v === undefined || v === '') continue;
      if (Array.isArray(v) && v.length === 0) continue;
      const cleaned = pruneEmptyJson(v);
      if (cleaned && typeof cleaned === 'object' && !Array.isArray(cleaned) && Object.keys(cleaned).length === 0) continue;
      out[k] = cleaned;
    }
    return out;
  }
  return val;
}

function formatCell(val) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val).replace(/[\t\r\n]+/g, ' ');
}

export function jsonToToon(rawJson, { pruneNulls = true } = {}) {
  const inputStr = String(rawJson ?? '').trim();
  const parsedRaw = JSON.parse(inputStr);
  const parsed = pruneNulls ? pruneEmptyJson(parsedRaw) : parsedRaw;

  let compact;
  if (Array.isArray(parsed) && parsed.length > 0 && parsed.every((x) => x && typeof x === 'object' && !Array.isArray(x))) {
    const colSet = new Set();
    for (const row of parsed) {
      for (const k of Object.keys(row)) colSet.add(k);
    }
    const cols = [...colSet];
    const lines = [`@table[${parsed.length}]{${cols.join(',')}}:`];
    for (const row of parsed) {
      lines.push(cols.map((c) => formatCell(row[c])).join('\t'));
    }
    compact = lines.join('\n');
  } else {
    compact = JSON.stringify(parsed);
  }

  const origTokens = approxTokens(inputStr);
  const compactTokens = approxTokens(compact);
  const savedPct = Math.max(0, Math.round(((origTokens - compactTokens) / origTokens) * 1000) / 10);

  return {
    originalChars: inputStr.length,
    compactChars: compact.length,
    origTokens,
    compactTokens,
    savedTokens: Math.max(0, origTokens - compactTokens),
    savedPct,
    compact,
  };
}

// Offline JSONL / NDJSON validator, LLM SFT chat dataset auditor & converter

export function analyzeJsonl(rawText) {
  const lines = String(rawText ?? '').split(/\r?\n/);
  const records = [];
  const errors = [];
  const keyFreq = {};
  let sftCount = 0;
  const roleCounts = {};
  let totalChars = 0;

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;
    try {
      const obj = JSON.parse(trimmed);
      records.push(obj);
      totalChars += trimmed.length;
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
        for (const k of Object.keys(obj)) keyFreq[k] = (keyFreq[k] ?? 0) + 1;
        if (Array.isArray(obj.messages)) {
          sftCount++;
          for (const msg of obj.messages) {
            if (msg && typeof msg.role === 'string') {
              roleCounts[msg.role] = (roleCounts[msg.role] ?? 0) + 1;
            }
          }
        }
      }
    } catch (e) {
      errors.push({ line: i + 1, error: e.message });
    }
  }

  const topKeys = Object.entries(keyFreq)
    .sort((a, b) => b[1] - a[1])
    .map(([key, count]) => ({ key, count }));

  return {
    valid: errors.length === 0 && records.length > 0,
    recordCount: records.length,
    errorCount: errors.length,
    errors,
    topKeys,
    sftRecords: sftCount,
    roleCounts,
    approxTokens: Math.ceil(totalChars / 3.6),
    records,
  };
}

export function jsonlToJsonArray(rawText) {
  const r = analyzeJsonl(rawText);
  return JSON.stringify(r.records, null, 2);
}

export function jsonArrayToJsonl(rawJson) {
  const arr = JSON.parse(String(rawJson ?? '[]'));
  if (!Array.isArray(arr)) throw new Error('Input must be a JSON array');
  return arr.map((item) => JSON.stringify(item)).join('\n');
}

export function extractFieldValues(records, fieldPath) {
  const segs = String(fieldPath ?? '').split('.').filter(Boolean);
  if (!segs.length) return [];
  return records.map((rec) => {
    let cur = rec;
    for (const s of segs) {
      if (cur === null || cur === undefined) return undefined;
      cur = cur[s];
    }
    return cur;
  });
}

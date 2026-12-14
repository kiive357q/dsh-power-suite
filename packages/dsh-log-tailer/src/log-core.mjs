/**
 * O(1) tail-seek log reader with JSONL support, severity classification, and secret redaction.
 */

import { open } from 'node:fs/promises';
import { resolve } from 'node:path';

const MAX_TAIL_BYTES = 256 * 1024;

export function redactLine(line) {
  return String(line || '')
    .replace(/\bsk-(?:proj-|ant-|live-|test-)?[A-Za-z0-9_-]{24,}\b/g, 'sk-***REDACTED***')
    .replace(/\bgh[pousr]_[A-Za-z0-9]{25,}\b/g, 'gh*_***REDACTED***')
    .replace(/\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g, 'AKIA***REDACTED***')
    .replace(/(Bearer\s+)[A-Za-z0-9._-]{16,}/gi, '$1***REDACTED***');
}

export function detectLevel(line) {
  const s = String(line || '');
  if (s.startsWith('{') && s.endsWith('}')) {
    try {
      const obj = JSON.parse(s);
      const lv = String(obj.level || obj.severity || '').toLowerCase();
      if (lv.includes('err') || lv.includes('fatal') || lv.includes('crit')) return 'error';
      if (lv.includes('warn')) return 'warn';
      if (lv.includes('debug') || lv.includes('trace')) return 'debug';
      if (lv.includes('info')) return 'info';
    } catch {}
  }
  if (/\b(?:ERROR|FATAL|CRITICAL|EXCEPTION|TRACEBACK|PANIC)\b/i.test(s)) return 'error';
  if (/\b(?:WARN|WARNING)\b/i.test(s)) return 'warn';
  if (/\b(?:DEBUG|TRACE)\b/i.test(s)) return 'debug';
  if (/\bINFO\b/i.test(s)) return 'info';
  return 'other';
}

export async function tailLogFile(filePath, { lines = 120, level = 'all', query = '' } = {}) {
  const abs = resolve(String(filePath || ''));
  const lineCap = Math.max(5, Math.min(500, Number(lines) || 120));
  const fh = await open(abs, 'r');
  let rawText = '';
  let fileSize = 0;
  let truncatedHead = false;
  try {
    const st = await fh.stat();
    if (!st.isFile()) throw new Error('Target path is not a regular file');
    fileSize = st.size;
    const readBytes = Math.min(fileSize, MAX_TAIL_BYTES);
    const start = Math.max(0, fileSize - readBytes);
    truncatedHead = start > 0;
    const buf = Buffer.alloc(readBytes);
    await fh.read(buf, 0, readBytes, start);
    rawText = buf.toString('utf8');
  } finally {
    await fh.close();
  }

  let split = rawText.split(/\r?\n/);
  if (truncatedHead && split.length > 1) split = split.slice(1);
  if (split.length && split[split.length - 1] === '') split.pop();

  const counts = { error: 0, warn: 0, info: 0, debug: 0, other: 0 };
  const allRows = split.map((raw, idx) => {
    const text = redactLine(raw);
    const lv = detectLevel(text);
    counts[lv] += 1;
    return { idx: idx + 1, level: lv, text };
  });

  const lvFilter = String(level || 'all').toLowerCase();
  const needle = String(query || '').trim().toLowerCase();
  const filtered = allRows.filter((r) => {
    if (lvFilter !== 'all' && r.level !== lvFilter) return false;
    if (needle && !r.text.toLowerCase().includes(needle)) return false;
    return true;
  });

  return {
    ok: true,
    file: abs,
    fileSize,
    truncatedHead,
    totalScannedLines: allRows.length,
    counts,
    entries: filtered.slice(-lineCap),
  };
}

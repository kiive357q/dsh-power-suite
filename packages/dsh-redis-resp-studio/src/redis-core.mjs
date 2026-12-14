// Offline Redis RESP wire-protocol codec, command safety linter & RAM estimator

const enc = new TextEncoder();

function splitRedisArgs(cmdLine) {
  const args = [];
  let cur = '';
  let quote = null;
  const s = String(cmdLine ?? '').trim();
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quote) {
      if (ch === '\\' && i + 1 < s.length) { cur += s[++i]; continue; }
      if (ch === quote) { quote = null; continue; }
      cur += ch;
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; continue; }
    if (/\s/.test(ch)) {
      if (cur) { args.push(cur); cur = ''; }
      continue;
    }
    cur += ch;
  }
  if (cur) args.push(cur);
  return args;
}

export function encodeRedisResp(cmdLine) {
  const args = Array.isArray(cmdLine) ? cmdLine.map(String) : splitRedisArgs(cmdLine);
  if (!args.length) throw new Error('Empty Redis command');
  const parts = [`*${args.length}`];
  for (const a of args) {
    const byteLen = enc.encode(a).length;
    parts.push(`$${byteLen}`, a);
  }
  const raw = parts.join('\r\n') + '\r\n';
  const escaped = raw.replace(/\r/g, '\\r').replace(/\n/g, '\\n\n').trimEnd();
  return { args, raw, escaped, warnings: lintRedisCommand(args) };
}

export function lintRedisCommand(args) {
  if (!args.length) return [];
  const op = args[0].toUpperCase();
  const warnings = [];
  if (op === 'KEYS') {
    warnings.push('O(N) blocking command KEYS blocks single-threaded Redis event loop; use SCAN instead.');
  }
  if (op === 'FLUSHALL' || op === 'FLUSHDB') {
    warnings.push(`Destructive ${op} wipes entire database/instance; prefer FLUSHDB ASYNC in non-prod only.`);
  }
  if (op === 'SET' && !args.some((x) => ['EX', 'PX', 'EXAT', 'PXAT', 'KEEPTTL'].includes(x.toUpperCase()))) {
    warnings.push('SET without EX/PX TTL creates immortal keys (eviction/OOM risk).');
  }
  if (op === 'DEL' && args.length > 5) {
    warnings.push('Prefer UNLINK over DEL for large/multi-key non-blocking asynchronous reclamation.');
  }
  return warnings;
}

export function estimateRedisMemory({ type = 'string', keyCount = 100_000, avgKeyBytes = 32, avgValBytes = 128, hasTtl = true } = {}) {
  const n = Math.max(1, Number(keyCount) || 1);
  const kB = Math.max(1, Number(avgKeyBytes) || 32);
  const vB = Math.max(1, Number(avgValBytes) || 128);
  // 64-bit jemalloc dictEntry (~24B) + robj (~16B) + SDS headers (~16B) + optional expire dictEntry (~32B)
  const baseOverhead = 56 + (hasTtl ? 32 : 0);
  const typeOverhead = type === 'hash' ? 48 : type === 'zset' ? 96 : type === 'stream' ? 128 : 0;
  const bytesPerEntry = baseOverhead + typeOverhead + kB + vB;
  const totalBytes = n * bytesPerEntry;
  const totalMb = Math.round((totalBytes / (1024 * 1024)) * 100) / 100;
  return { type, keyCount: n, bytesPerEntry, totalBytes, totalMb };
}

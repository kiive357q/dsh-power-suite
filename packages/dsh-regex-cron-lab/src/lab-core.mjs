/**
 * Pure browser-safe & Node-safe Regex debugger, 5-field Cron evaluator,
 * offline JWT decoder, and Unix Epoch / Base64 utilities.
 */

export const REGEX_PRESETS = Object.freeze([
  { id: 'email', name: 'Email', pattern: '([a-zA-Z0-9._%+-]+)@([a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})', flags: 'g' },
  { id: 'semver', name: 'SemVer', pattern: 'v?(\\d+)\\.(\\d+)\\.(\\d+)(?:-([0-9A-Za-z.-]+))?', flags: 'g' },
  { id: 'iso-date', name: 'ISO-8601 Date', pattern: '(\\d{4})-(\\d{2})-(\\d{2})(?:T(\\d{2}):(\\d{2}):(\\d{2}))?', flags: 'g' },
  { id: 'ipv4', name: 'IPv4', pattern: '\\b(?:(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\b', flags: 'g' },
  { id: 'uuid', name: 'UUID v4', pattern: '[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}', flags: 'gi' },
  { id: 'md-link', name: 'Markdown Link', pattern: '\\[([^\\]]+)\\]\\((https?:\\/\\/[^)\\s]+)\\)', flags: 'g' },
]);

export function runRegexTest(pattern, flags = 'g', sample = '', replacement = null) {
  if (!pattern || String(pattern).length > 500) {
    return { ok: false, error: 'Pattern must be between 1 and 500 characters.' };
  }
  const cleanFlags = [...new Set(String(flags || '').replace(/[^gimsuyd]/g, ''))].join('');
  let re;
  try {
    re = new RegExp(pattern, cleanFlags.includes('g') ? cleanFlags : `${cleanFlags}g`);
  } catch (err) {
    return { ok: false, error: err.message };
  }

  const input = String(sample || '').slice(0, 50_000);
  const matches = [];
  let m;
  let guard = 0;
  while ((m = re.exec(input)) !== null && guard < 200) {
    guard += 1;
    matches.push({
      index: m.index,
      match: m[0],
      groups: m.slice(1),
      named: m.groups ? { ...m.groups } : null,
    });
    if (m[0] === '') re.lastIndex += 1;
  }

  let replaced = null;
  if (typeof replacement === 'string') {
    try {
      const repRe = new RegExp(pattern, cleanFlags);
      replaced = input.replace(repRe, replacement);
    } catch {}
  }

  return { ok: true, count: matches.length, truncated: guard >= 200, matches, replaced };
}

function parseCronField(field, min, max, isDow = false) {
  const allowed = new Set();
  const parts = String(field || '').trim().split(',');
  if (!parts.length) throw new Error('Empty cron field');

  for (const part of parts) {
    const [rangePart, stepPart] = part.split('/');
    const step = stepPart !== undefined ? Number(stepPart) : 1;
    if (!Number.isInteger(step) || step < 1) throw new Error(`Invalid step in "${part}"`);

    let start = min;
    let end = max;
    if (rangePart === '*') {
      start = min;
      end = max;
    } else if (rangePart.includes('-')) {
      const [a, b] = rangePart.split('-').map(Number);
      if (!Number.isInteger(a) || !Number.isInteger(b)) throw new Error(`Invalid range "${part}"`);
      start = a;
      end = b;
    } else {
      const val = Number(rangePart);
      if (!Number.isInteger(val)) throw new Error(`Invalid value "${part}"`);
      start = val;
      end = stepPart !== undefined ? max : val;
    }

    if (isDow) {
      if (start === 7) start = 0;
      if (end === 7) end = 7;
    }
    if (start < min || end > (isDow ? 7 : max) || start > end) {
      throw new Error(`Value out of range [${min}-${max}] in "${part}"`);
    }
    for (let v = start; v <= end; v += step) {
      allowed.add(isDow && v === 7 ? 0 : v);
    }
  }
  return allowed;
}

export function describeCron(expr) {
  const parts = String(expr || '').trim().split(/\s+/);
  if (parts.length !== 5) throw new Error('Cron expression must have exactly 5 fields: min hour dom month dow');
  const [min, hour, dom, mon, dow] = parts;
  if (expr.trim() === '* * * * *') return 'Every minute';
  const bits = [];
  if (min.startsWith('*/')) bits.push(`every ${min.slice(2)} minutes`);
  else if (min === '*') bits.push('every minute');
  else bits.push(`at minute ${min}`);

  if (hour.startsWith('*/')) bits.push(`every ${hour.slice(2)} hours`);
  else if (hour !== '*') bits.push(`past hour ${hour}`);

  if (dom !== '*') bits.push(`on day-of-month ${dom}`);
  if (mon !== '*') bits.push(`in month ${mon}`);
  if (dow !== '*') bits.push(`on weekday ${dow} (0=Sun)`);
  return bits.join(', ');
}

export function evaluateCron(expr, { count = 10, fromDate = new Date() } = {}) {
  const parts = String(expr || '').trim().split(/\s+/);
  if (parts.length !== 5) return { ok: false, error: 'Expected 5-field cron: <min> <hour> <dom> <month> <dow>' };
  try {
    const mins = parseCronField(parts[0], 0, 59);
    const hours = parseCronField(parts[1], 0, 23);
    const doms = parseCronField(parts[2], 1, 31);
    const months = parseCronField(parts[3], 1, 12);
    const dows = parseCronField(parts[4], 0, 6, true);
    const domWild = parts[2] === '*';
    const dowWild = parts[4] === '*';

    const cap = Math.max(1, Math.min(25, Number(count) || 10));
    const cursor = new Date(fromDate.getTime());
    cursor.setUTCSeconds(0, 0);
    cursor.setUTCMinutes(cursor.getUTCMinutes() + 1);

    const runs = [];
    // Search up to 366 days ahead (527,040 minutes max) in deterministic UTC
    const maxIter = 527_040;
    for (let i = 0; i < maxIter && runs.length < cap; i += 1) {
      const m = cursor.getUTCMonth() + 1;
      if (!months.has(m)) {
        cursor.setUTCMonth(cursor.getUTCMonth() + 1, 1);
        cursor.setUTCHours(0, 0, 0, 0);
        continue;
      }
      const domMatch = doms.has(cursor.getUTCDate());
      const dowMatch = dows.has(cursor.getUTCDay());
      const dayOk = domWild && dowWild ? true : domWild ? dowMatch : dowWild ? domMatch : (domMatch || dowMatch);
      if (!dayOk) {
        cursor.setUTCDate(cursor.getUTCDate() + 1);
        cursor.setUTCHours(0, 0, 0, 0);
        continue;
      }
      if (!hours.has(cursor.getUTCHours())) {
        cursor.setUTCHours(cursor.getUTCHours() + 1, 0, 0, 0);
        continue;
      }
      if (mins.has(cursor.getUTCMinutes())) {
        runs.push(cursor.toISOString());
      }
      cursor.setUTCMinutes(cursor.getUTCMinutes() + 1);
    }

    return { ok: true, expression: parts.join(' '), description: describeCron(parts.join(' ')), nextRuns: runs };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

function decodeBase64Url(segment) {
  const padded = String(segment || '').replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((String(segment || '').length + 3) % 4);
  if (typeof Buffer !== 'undefined') return Buffer.from(padded, 'base64').toString('utf8');
  const bin = atob(padded);
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function decodeJwtOffline(token, nowSec = Math.floor(Date.now() / 1000)) {
  const raw = String(token || '').trim().replace(/^Bearer\s+/i, '');
  const parts = raw.split('.');
  if (parts.length !== 3) return { ok: false, error: 'JWT must have 3 dot-separated segments (header.payload.signature).' };
  try {
    const header = JSON.parse(decodeBase64Url(parts[0]));
    const payload = JSON.parse(decodeBase64Url(parts[1]));
    const expired = typeof payload.exp === 'number' ? payload.exp < nowSec : null;
    const expiresAt = typeof payload.exp === 'number' ? new Date(payload.exp * 1000).toISOString() : null;
    const issuedAt = typeof payload.iat === 'number' ? new Date(payload.iat * 1000).toISOString() : null;
    return { ok: true, header, payload, expired, expiresAt, issuedAt, signaturePresent: parts[2].length > 0 };
  } catch (err) {
    return { ok: false, error: `Invalid JWT encoding: ${err.message}` };
  }
}

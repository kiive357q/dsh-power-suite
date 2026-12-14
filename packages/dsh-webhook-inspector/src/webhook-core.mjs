/**
 * Pure webhook event normalizer, header redactor & cURL builder (browser + Node safe).
 */

const SENSITIVE_HEADERS = new Set(['authorization', 'proxy-authorization', 'cookie', 'set-cookie', 'x-api-key']);

export function sanitizeChannel(raw) {
  const clean = String(raw || 'default').trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32);
  return clean || 'default';
}

export function maskHeaders(headers = {}) {
  const out = {};
  for (const [k, v] of Object.entries(headers || {})) {
    const lk = k.toLowerCase();
    const val = Array.isArray(v) ? v.join(', ') : String(v ?? '');
    out[lk] = SENSITIVE_HEADERS.has(lk) ? '***REDACTED***' : val;
  }
  return out;
}

export function buildReplayCurl(event, targetUrl = 'http://127.0.0.1:3000/webhook') {
  const parts = [`curl -X ${event.method || 'POST'}`];
  const ct = event.headers?.['content-type'];
  if (ct) parts.push(`-H ${JSON.stringify(`Content-Type: ${ct}`)}`);
  for (const [k, v] of Object.entries(event.headers || {})) {
    if (k.startsWith('x-') && v !== '***REDACTED***') {
      parts.push(`-H ${JSON.stringify(`${k}: ${v}`)}`);
    }
  }
  if (event.rawBody) {
    parts.push(`--data-raw ${JSON.stringify(event.rawBody)}`);
  }
  parts.push(JSON.stringify(targetUrl));
  return parts.join(' \\\n  ');
}

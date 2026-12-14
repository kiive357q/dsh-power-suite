// Offline HAR 1.2 latency/payload analyzer & cookie/token privacy sanitizer

const SECRET_HDRS = new Set([
  'authorization', 'proxy-authorization', 'cookie', 'set-cookie',
  'x-api-key', 'api-key', 'x-auth-token', 'x-csrf-token',
]);

export function analyzeHar(rawJson) {
  const har = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
  const entries = Array.isArray(har?.log?.entries) ? har.log.entries : [];
  let totalBytes = 0;
  let secretHeaderHits = 0;
  const statusClasses = { '2xx': 0, '3xx': 0, '4xx': 0, '5xx': 0, other: 0 };

  const rows = entries.map((e, idx) => {
    const req = e?.request || {};
    const res = e?.response || {};
    const status = Number(res.status) || 0;
    const cls = status >= 200 && status < 600 ? `${Math.floor(status / 100)}xx` : 'other';
    statusClasses[cls] = (statusClasses[cls] ?? 0) + 1;

    const bytes = Math.max(0, Number(res.bodySize > 0 ? res.bodySize : res?.content?.size) || 0);
    totalBytes += bytes;
    const timeMs = Math.round((Number(e?.time) || 0) * 10) / 10;

    for (const h of [...(req.headers || []), ...(res.headers || [])]) {
      if (SECRET_HDRS.has(String(h?.name || '').toLowerCase())) secretHeaderHits++;
    }

    return {
      index: idx + 1,
      method: req.method || 'GET',
      url: req.url || '',
      status,
      timeMs,
      bytes,
    };
  });

  const slowest = [...rows].sort((a, b) => b.timeMs - a.timeMs).slice(0, 10);
  const largest = [...rows].sort((a, b) => b.bytes - a.bytes).slice(0, 10);

  return {
    totalRequests: rows.length,
    totalBytes,
    totalKb: Math.round((totalBytes / 1024) * 10) / 10,
    statusClasses,
    secretHeaderHits,
    slowest,
    largest,
  };
}

export function sanitizeHar(rawJson) {
  const har = JSON.parse(typeof rawJson === 'string' ? rawJson : JSON.stringify(rawJson));
  const entries = Array.isArray(har?.log?.entries) ? har.log.entries : [];
  let redactedCount = 0;

  for (const e of entries) {
    for (const side of [e?.request, e?.response]) {
      if (!side) continue;
      if (Array.isArray(side.cookies) && side.cookies.length) {
        redactedCount += side.cookies.length;
        side.cookies = [];
      }
      if (Array.isArray(side.headers)) {
        side.headers = side.headers.map((h) => {
          if (SECRET_HDRS.has(String(h?.name || '').toLowerCase())) {
            redactedCount++;
            return { ...h, value: '[REDACTED]' };
          }
          return h;
        });
      }
    }
    if (e?.request?.postData?.text) {
      e.request.postData.text = e.request.postData.text.replace(
        /("(?:password|token|secret|api_key|apiKey)"\s*:\s*)"[^"]*"/gi,
        '$1"[REDACTED]"',
      );
    }
  }

  return { redactedCount, sanitizedJson: JSON.stringify(har, null, 2) };
}

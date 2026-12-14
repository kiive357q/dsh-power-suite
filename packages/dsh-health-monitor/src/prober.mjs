/**
 * Concurrent HTTP health prober with cloud-metadata SSRF guard.
 */

const BLOCKED_HOSTS = new Set(['169.254.169.254', 'metadata.google.internal', 'metadata.goog']);

export const DEFAULT_TARGETS = Object.freeze([
  { id: 'ai-gateway', name: 'Local AI Gateway', url: 'http://127.0.0.1:4000/sys/health' },
  { id: 'ollama', name: 'Ollama API', url: 'http://127.0.0.1:11434/api/tags' },
  { id: 'dev-web', name: 'Local Web Dev', url: 'http://127.0.0.1:3000/' },
  { id: 'vite', name: 'Vite Dev Server', url: 'http://127.0.0.1:5173/' },
  { id: 'fastapi', name: 'Local API (8000)', url: 'http://127.0.0.1:8000/health' },
]);

export function validateProbeUrl(raw) {
  let u;
  try {
    u = new URL(String(raw || '').trim());
  } catch {
    throw new Error('Invalid URL');
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') {
    throw new Error(`Unsupported protocol: ${u.protocol}`);
  }
  if (BLOCKED_HOSTS.has(u.hostname.toLowerCase())) {
    throw new Error(`Blocked metadata host: ${u.hostname}`);
  }
  return u.toString();
}

export async function probeEndpoint(target, { timeoutMs = 2500 } = {}) {
  const safeUrl = validateProbeUrl(target.url || target);
  const cap = Math.max(300, Math.min(10000, Number(timeoutMs) || 2500));
  const t0 = performance.now();
  try {
    const res = await fetch(safeUrl, { method: 'GET', signal: AbortSignal.timeout(cap) });
    const latencyMs = Math.round(performance.now() - t0);
    return {
      id: target.id || safeUrl,
      name: target.name || safeUrl,
      url: safeUrl,
      online: res.ok,
      status: res.status,
      latencyMs,
      error: null,
      checkedAt: new Date().toISOString(),
    };
  } catch (err) {
    const latencyMs = Math.round(performance.now() - t0);
    return {
      id: target.id || safeUrl,
      name: target.name || safeUrl,
      url: safeUrl,
      online: false,
      status: 0,
      latencyMs,
      error: String(err?.cause?.code || err?.name || err?.message || 'unreachable'),
      checkedAt: new Date().toISOString(),
    };
  }
}

export async function probeAllEndpoints(targets, options = {}) {
  return Promise.all((Array.isArray(targets) ? targets : []).map((t) => probeEndpoint(t, options)));
}

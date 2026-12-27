import { auditSecurityHeaders, buildCorsHeaders, lookupHttpStatus } from './http-core.mjs';

export const name = 'http-status-headers';
export const inject = ['webServer'];

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

async function readJsonBody(req, maxBytes = 128 * 1024) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) {
      const err = new Error('Payload too large');
      err.status = 413;
      throw err;
    }
    chunks.push(chunk);
  }
  if (!size) return {};
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export async function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/http-ref-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/http-ref-api'.length) || '/';
        if (req.method === 'GET' && sub === '/status') {
          const q = url.searchParams.get('q') || '';
          sendJson(res, 200, { ok: true, results: lookupHttpStatus(q) });
          return;
        }
        if (req.method === 'POST' && sub === '/audit') {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, ...auditSecurityHeaders(body.headers ?? '') });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'http-status-headers: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'http-code',
      description: 'Lookup RFC HTTP status codes by number or keyword offline (zero tokens)',
      input: { hint: '<code-or-keyword>' },
      handler: async (inv) => {
        const q = String(inv?.rawInput ?? '').trim();
        const matches = lookupHttpStatus(q);
        if (!matches.length) return { kind: 'error', text: `No HTTP status matched "${q}".` };
        const lines = matches.slice(0, 12).map(
          (s) => `${s.code} ${s.phrase} [retry=${s.retryable ? 'yes' : 'no'}, cache=${s.cacheable ? 'yes' : 'no'}] — ${s.summary}`,
        );
        return { kind: 'success', text: lines.join('\n') };
      },
    }), 'http-status-headers: /http-code');

    cmdCtx.effect(() => commands.register({
      name: 'cors-gen',
      description: 'Generate RFC-compliant CORS response headers with credentials validation (zero tokens)',
      input: { hint: '<origin> [methods=GET,POST,OPTIONS]' },
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        const origin = parts[0] || 'https://app.example.com';
        const methods = parts[1] ? parts[1].split(',').map((m) => m.trim().toUpperCase()).filter(Boolean) : ['GET', 'POST', 'OPTIONS'];
        const res = buildCorsHeaders({ origin, methods, credentials: origin !== '*' });
        return { kind: 'success', text: res.text };
      },
    }), 'http-status-headers: /cors-gen');
  });
}

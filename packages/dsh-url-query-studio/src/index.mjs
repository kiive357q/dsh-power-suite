import { cleanTrackingUrl, parseUrlBreakdown } from './url-core.mjs';

export const name = 'url-query-studio';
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

export async function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/url-studio-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/url-studio-api'.length) || '/';
        if (req.method === 'GET' && sub === '/parse') {
          const target = url.searchParams.get('u');
          if (!target) {
            sendJson(res, 400, { ok: false, error: 'Missing ?u=' });
            return;
          }
          sendJson(res, 200, { ok: true, parsed: parseUrlBreakdown(target), cleaned: cleanTrackingUrl(target) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'url-query-studio: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'url-parse',
      description: 'Inspect URL components, query params, trackers & IDN/credential warnings offline (zero tokens)',
      input: { hint: '<url>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '').trim();
        if (!raw) return { kind: 'error', text: 'Usage: /url-parse <https://...>' };
        try {
          const p = parseUrlBreakdown(raw);
          const lines = [
            `Host: ${p.protocol}//${p.hostname}${p.port ? `:${p.port}` : ''} | Path: ${p.pathname}${p.hash}`,
            `Query params (${p.params.length}, trackers=${p.trackerCount}):`,
            ...p.params.slice(0, 20).map((kv) => `  ${kv.key} = ${kv.value}${kv.isTracker ? ' [TRACKER]' : ''}`),
          ];
          if (p.warnings.length) lines.push(`Warnings: ${p.warnings.join('; ')}`);
          return { kind: 'success', text: lines.join('\n') };
        } catch (err) {
          return { kind: 'error', text: `Invalid URL: ${err.message}` };
        }
      },
    }), 'url-query-studio: /url-parse');

    cmdCtx.effect(() => commands.register({
      name: 'url-clean',
      description: 'Strip UTM/fbclid/gclid/spm/si tracking query parameters from a URL offline (zero tokens)',
      input: { hint: '<url>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '').trim();
        if (!raw) return { kind: 'error', text: 'Usage: /url-clean <https://...>' };
        try {
          const c = cleanTrackingUrl(raw, { sortParams: true });
          return {
            kind: 'success',
            text: `Clean URL (removed ${c.removedCount} tracker(s): ${c.removed.join(', ') || 'none'}):\n${c.cleanUrl}`,
          };
        } catch (err) {
          return { kind: 'error', text: `Invalid URL: ${err.message}` };
        }
      },
    }), 'url-query-studio: /url-clean');
  });
}

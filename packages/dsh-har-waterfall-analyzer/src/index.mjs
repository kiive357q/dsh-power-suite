import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { analyzeHar, sanitizeHar } from './har-core.mjs';

export const name = 'har-waterfall-analyzer';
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

async function readJsonBody(req, maxBytes = 2 * 1024 * 1024) {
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
    path: '/har-lab-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/har-lab-api'.length) || '/';
        if (req.method === 'POST' && sub === '/analyze') {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, ...analyzeHar(body.har ?? '{}') });
          return;
        }
        if (req.method === 'POST' && sub === '/sanitize') {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, ...sanitizeHar(body.har ?? '{}') });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'har-waterfall-analyzer: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'har-summary',
      description: 'Analyze a local .har capture for slowest requests, error statuses & leaked auth headers (zero tokens)',
      input: { hint: '<capture.har>' },
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? '').trim();
        if (!file) return { kind: 'error', text: 'Usage: /har-summary <capture.har>' };
        try {
          const raw = await readFile(resolve(file), 'utf8');
          const r = analyzeHar(raw);
          const lines = [
            `HAR Summary: ${r.totalRequests} req(s) | ${r.totalKb} KiB | 2xx=${r.statusClasses['2xx']} 4xx=${r.statusClasses['4xx']} 5xx=${r.statusClasses['5xx']} | Sensitive headers=${r.secretHeaderHits}`,
            'Slowest Requests:',
            ...r.slowest.slice(0, 8).map((s) => `  ${String(s.timeMs).padStart(7)}ms [${s.status}] ${s.method} ${s.url.slice(0, 90)}`),
          ];
          return { kind: 'success', text: lines.join('\n') };
        } catch (err) {
          return { kind: 'error', text: `HAR analysis error: ${err.message}` };
        }
      },
    }), 'har-waterfall-analyzer: /har-summary');
  });
}

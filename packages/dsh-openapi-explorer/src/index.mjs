import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { buildEndpointSnippets, parseOpenApiSpec } from './openapi-core.mjs';

export const name = 'openapi-explorer';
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
    path: '/openapi-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/openapi-api'.length) || '/';
        if (req.method === 'GET' && sub === '/read') {
          const file = url.searchParams.get('file') || '';
          if (!file.trim()) {
            sendJson(res, 400, { ok: false, error: 'file parameter required' });
            return;
          }
          const raw = await readFile(resolve(file), 'utf8');
          sendJson(res, 200, { ok: true, raw, ...parseOpenApiSpec(raw) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'openapi-explorer: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'openapi-list',
      description: 'List all endpoints in a local OpenAPI / Swagger JSON file (zero tokens)',
      input: { hint: '<openapi.json>' },
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? '').trim();
        if (!file) return { kind: 'error', text: 'Usage: /openapi-list <path-to-openapi.json>' };
        try {
          const parsed = parseOpenApiSpec(await readFile(resolve(file), 'utf8'));
          const rows = parsed.endpoints.slice(0, 40).map((e) => `• ${e.method.padEnd(6)} ${e.path}${e.summary ? ` — ${e.summary}` : ''}`);
          return {
            kind: 'success',
            text: `${parsed.title} v${parsed.version} (${parsed.endpointCount} endpoints · base ${parsed.baseUrl}):\n${rows.join('\n')}`,
          };
        } catch (err) {
          return { kind: 'error', text: `OpenAPI parse error: ${err.message}` };
        }
      },
    }), 'openapi-explorer: /openapi-list');
  });
}

export { buildEndpointSnippets };

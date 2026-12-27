import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { jsonToToml, parseToml } from './toml-core.mjs';

export const name = 'toml-config-lab';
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
    path: '/toml-lab-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/toml-lab-api'.length) || '/';
        if (req.method === 'GET' && sub === '/read') {
          const file = url.searchParams.get('file') || '';
          if (!file.trim()) {
            sendJson(res, 400, { ok: false, error: 'file parameter required' });
            return;
          }
          const raw = await readFile(resolve(file), 'utf8');
          const parsed = parseToml(raw);
          sendJson(res, 200, { ok: true, raw, parsed });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'toml-config-lab: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'toml-json',
      description: 'Parse a local .toml / .ini file (pyproject.toml, Cargo.toml) into formatted JSON (zero tokens)',
      input: { hint: '<file.toml>' },
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? '').trim();
        if (!file) return { kind: 'error', text: 'Usage: /toml-json <path-to-file.toml>' };
        try {
          const parsed = parseToml(await readFile(resolve(file), 'utf8'));
          return { kind: 'success', text: JSON.stringify(parsed, null, 2).slice(0, 3200) };
        } catch (err) {
          return { kind: 'error', text: `TOML parse error: ${err.message}` };
        }
      },
    }), 'toml-config-lab: /toml-json');
  });
}

export { jsonToToml };

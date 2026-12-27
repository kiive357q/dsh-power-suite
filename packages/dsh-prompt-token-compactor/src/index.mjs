import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { jsonToToon } from './compact-core.mjs';

export const name = 'prompt-token-compactor';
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

async function readJsonBody(req, maxBytes = 512 * 1024) {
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
    path: '/token-compact-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/token-compact-api'.length) || '/';
        if (req.method === 'POST' && sub === '/compact') {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, ...jsonToToon(body.json ?? '[]', { pruneNulls: body.pruneNulls !== false }) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'prompt-token-compactor: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'compact-json',
      description: 'Compact a local JSON payload into LLM token-saving TOON/TSV schema-once notation offline (zero tokens)',
      input: { hint: '<file.json>' },
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? '').trim();
        if (!file) return { kind: 'error', text: 'Usage: /compact-json <data.json>' };
        try {
          const raw = await readFile(resolve(file), 'utf8');
          const r = jsonToToon(raw);
          return {
            kind: 'success',
            text: `Saved ${r.savedPct}% (~${r.origTokens} -> ~${r.compactTokens} tokens):\n${r.compact.slice(0, 3000)}`,
          };
        } catch (err) {
          return { kind: 'error', text: `Compact error: ${err.message}` };
        }
      },
    }), 'prompt-token-compactor: /compact-json');
  });
}

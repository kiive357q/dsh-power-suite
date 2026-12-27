import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { auditTsConfig } from './ts-core.mjs';

export const name = 'tsconfig-eslint-auditor';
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

async function readJsonBody(req, maxBytes = 256 * 1024) {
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
    path: '/ts-audit-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/ts-audit-api'.length) || '/';
        if (req.method === 'POST' && sub === '/audit') {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, ...auditTsConfig(body.jsonc ?? '{}') });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'tsconfig-eslint-auditor: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'ts-audit',
      description: 'Audit a local tsconfig.json (JSONC supported) for strictness & ESM moduleResolution hygiene (zero tokens)',
      input: { hint: '[tsconfig.json]' },
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? '').trim() || 'tsconfig.json';
        try {
          const raw = await readFile(resolve(file), 'utf8');
          const r = auditTsConfig(raw);
          const lines = [
            `tsconfig Audit: ${r.score}/100 (Grade ${r.grade}) | target=${r.target}, module=${r.module}, moduleResolution=${r.moduleResolution}`,
            ...r.findings.map((f) => `  [${f.severity.toUpperCase()}] ${f.rule}: ${f.message}`),
          ];
          return { kind: r.score < 60 ? 'error' : 'success', text: lines.join('\n') };
        } catch (err) {
          return { kind: 'error', text: `tsconfig audit error: ${err.message}` };
        }
      },
    }), 'tsconfig-eslint-auditor: /ts-audit');
  });
}

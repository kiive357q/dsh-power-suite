import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { auditPythonDeps } from './pydep-core.mjs';

export const name = 'python-dep-auditor';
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
    path: '/py-deps-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/py-deps-api'.length) || '/';
        if (req.method === 'POST' && sub === '/audit') {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, ...auditPythonDeps(body.text ?? '') });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'python-dep-auditor: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'py-deps',
      description: 'Audit a local requirements.txt or pyproject.toml for pinning, PEP 503 duplicates & index risks (zero tokens)',
      input: { hint: '<requirements.txt|pyproject.toml>' },
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? '').trim() || 'requirements.txt';
        try {
          const raw = await readFile(resolve(file), 'utf8');
          const r = auditPythonDeps(raw);
          const lines = [
            `Python Deps Audit (${r.sourceKind}): ${r.score}/100 | Total=${r.totalPackages}, Pinned=${r.pinnedCount}`,
            ...r.findings.slice(0, 15).map((f) => `  [${f.severity.toUpperCase()}] ${f.rule}${f.line ? ` (L${f.line})` : ''}: ${f.message}`),
          ];
          if (r.uvCmd) lines.push(`uv migration: ${r.uvCmd.slice(0, 400)}`);
          return { kind: r.findings.some((f) => f.severity === 'error') ? 'error' : 'success', text: lines.join('\n') };
        } catch (err) {
          return { kind: 'error', text: `Python deps audit error: ${err.message}` };
        }
      },
    }), 'python-dep-auditor: /py-deps');
  });
}

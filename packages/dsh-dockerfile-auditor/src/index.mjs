import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { auditDockerfile } from './docker-core.mjs';

export const name = 'dockerfile-auditor';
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
    path: '/docker-audit-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/docker-audit-api'.length) || '/';
        if (req.method === 'GET' && sub === '/read') {
          const target = resolve(url.searchParams.get('file') || join(process.cwd(), 'Dockerfile'));
          const raw = await readFile(target, 'utf8');
          sendJson(res, 200, { ok: true, file: target, raw, ...auditDockerfile(raw) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'dockerfile-auditor: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'docker-audit',
      description: 'Audit a local Dockerfile for security & size best practices (zero tokens)',
      input: { hint: '[path-to-Dockerfile]' },
      handler: async (inv) => {
        const file = resolve(String(inv?.rawInput ?? '').trim() || join(process.cwd(), 'Dockerfile'));
        try {
          const res = auditDockerfile(await readFile(file, 'utf8'));
          const rows = res.findings.map((f) => `• [${f.severity.toUpperCase()}] L${f.line} ${f.rule}: ${f.message}`);
          return {
            kind: res.score < 60 ? 'error' : 'success',
            text: `Dockerfile Audit (${file}) · Score: ${res.score}/100 (Grade ${res.grade}) · stages=${res.stageCount}\n${rows.join('\n') || 'All checks passed!'}`,
          };
        } catch (err) {
          return { kind: 'error', text: `Dockerfile read error: ${err.message}` };
        }
      },
    }), 'dockerfile-auditor: /docker-audit');
  });
}

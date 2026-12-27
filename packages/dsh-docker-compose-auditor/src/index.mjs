import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { auditComposeYaml } from './compose-core.mjs';

export const name = 'docker-compose-auditor';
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
    path: '/compose-audit-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/compose-audit-api'.length) || '/';
        if (req.method === 'POST' && sub === '/audit') {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, ...auditComposeYaml(body.yaml ?? '') });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'docker-compose-auditor: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'compose-audit',
      description: 'Audit a local docker-compose.yml for port collisions, depends_on cycles & security risks (zero tokens)',
      input: { hint: '<docker-compose.yml>' },
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? '').trim() || 'docker-compose.yml';
        try {
          const yaml = await readFile(resolve(file), 'utf8');
          const r = auditComposeYaml(yaml);
          const lines = [
            `Compose Audit: ${r.score}/100 | Services: ${r.serviceCount} | Errors: ${r.counts.error}, Warns: ${r.counts.warn}`,
          ];
          if (r.topology) lines.push('Topology:', r.topology);
          for (const f of r.findings.slice(0, 15)) {
            lines.push(`  [${f.severity.toUpperCase()}] ${f.rule}: ${f.message}`);
          }
          return { kind: r.counts.error > 0 ? 'error' : 'success', text: lines.join('\n') };
        } catch (err) {
          return { kind: 'error', text: `Compose audit error: ${err.message}` };
        }
      },
    }), 'docker-compose-auditor: /compose-audit');
  });
}

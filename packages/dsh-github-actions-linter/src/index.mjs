import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { auditWorkflowYaml } from './gha-core.mjs';

export const name = 'github-actions-linter';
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
    path: '/gha-lint-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/gha-lint-api'.length) || '/';
        if (req.method === 'POST' && sub === '/audit') {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, ...auditWorkflowYaml(body.yaml ?? '') });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'github-actions-linter: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'gha-audit',
      description: 'Audit a local GitHub Actions workflow YAML file for supply-chain & injection risks (zero tokens)',
      input: { hint: '<workflow.yml>' },
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? '').trim();
        if (!file) return { kind: 'error', text: 'Usage: /gha-audit <path-to-workflow.yml>' };
        try {
          const yaml = await readFile(resolve(file), 'utf8');
          const r = auditWorkflowYaml(yaml);
          const lines = [
            `GitHub Actions Audit: ${r.score}/100 (Grade ${r.grade}) | Actions: ${r.actionCount} | Errors: ${r.counts.error}, Warns: ${r.counts.warn}`,
            ...r.findings.slice(0, 15).map((f) => `  [${f.severity.toUpperCase()}] ${f.rule}${f.line ? ` (L${f.line})` : ''}: ${f.message}`),
          ];
          return { kind: r.counts.error > 0 ? 'error' : 'success', text: lines.join('\n') };
        } catch (err) {
          return { kind: 'error', text: `GHA audit error: ${err.message}` };
        }
      },
    }), 'github-actions-linter: /gha-audit');
  });
}

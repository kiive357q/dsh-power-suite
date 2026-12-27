import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { auditYamlK8s } from './k8s-core.mjs';

export const name = 'yaml-k8s-linter';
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
    path: '/k8s-lint-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/k8s-lint-api'.length) || '/';
        if (req.method === 'POST' && sub === '/audit') {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, ...auditYamlK8s(body.yaml ?? '') });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'yaml-k8s-linter: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'k8s-audit',
      description: 'Audit a local YAML / Kubernetes manifest offline for syntax, security & reliability issues (zero tokens)',
      input: { hint: '<manifest.yaml>' },
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? '').trim();
        if (!file) return { kind: 'error', text: 'Usage: /k8s-audit <manifest.yaml>' };
        try {
          const yaml = await readFile(resolve(file), 'utf8');
          const r = auditYamlK8s(yaml);
          const lines = [
            `YAML/K8s Audit Score: ${r.score}/100 (Grade ${r.grade}) | Docs: ${r.docCount} | Errors: ${r.counts.error}, Warns: ${r.counts.warn}, Info: ${r.counts.info}`,
          ];
          if (r.resources.length) {
            lines.push(`Resources: ${r.resources.map((x) => `${x.kind}/${x.name}`).join(', ')}`);
          }
          for (const f of r.findings.slice(0, 15)) {
            lines.push(`  [${f.severity.toUpperCase()}] ${f.rule}${f.line ? ` (L${f.line})` : ''}: ${f.message}`);
          }
          return { kind: r.counts.error > 0 ? 'error' : 'success', text: lines.join('\n') };
        } catch (err) {
          return { kind: 'error', text: `K8s audit error: ${err.message}` };
        }
      },
    }), 'yaml-k8s-linter: /k8s-audit');
  });
}

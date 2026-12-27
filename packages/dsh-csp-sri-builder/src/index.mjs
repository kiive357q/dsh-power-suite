import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { auditCspPolicy, computeSriHashes } from './csp-core.mjs';

export const name = 'csp-sri-builder';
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
    path: '/csp-sri-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/csp-sri-api'.length) || '/';
        if (req.method === 'POST' && sub === '/audit') {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, ...auditCspPolicy(body.csp ?? '') });
          return;
        }
        if (req.method === 'POST' && sub === '/sri') {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, ...(await computeSriHashes(body.content ?? '')) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'csp-sri-builder: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'sri',
      description: 'Compute Subresource Integrity (sha256/sha384/sha512) hashes for a local file or text (zero tokens)',
      input: { hint: '<file-or-text>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '').trim();
        if (!raw) return { kind: 'error', text: 'Usage: /sri <asset.js|inline-content>' };
        let payload = raw;
        try {
          payload = new Uint8Array(await readFile(resolve(raw)));
        } catch {
          // treat as literal content
        }
        const r = await computeSriHashes(payload);
        return {
          kind: 'success',
          text: `SRI (${r.byteLength} bytes):\n  ${r.sha256}\n  ${r.sha384}\n  ${r.sha512}\n${r.scriptTag}`,
        };
      },
    }), 'csp-sri-builder: /sri');

    cmdCtx.effect(() => commands.register({
      name: 'csp-audit',
      description: 'Audit a Content-Security-Policy header string for XSS bypasses offline (zero tokens)',
      input: { hint: '<csp-policy>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '').trim();
        if (!raw) return { kind: 'error', text: "Usage: /csp-audit default-src 'self'; object-src 'none'" };
        const r = auditCspPolicy(raw);
        const lines = [
          `CSP Security Score: ${r.score}/100 (${r.directiveCount} directive(s))`,
          ...r.findings.map((f) => `  [${f.severity.toUpperCase()}] ${f.rule}: ${f.message}`),
        ];
        return { kind: r.score < 60 ? 'error' : 'success', text: lines.join('\n') };
      },
    }), 'csp-sri-builder: /csp-audit');
  });
}

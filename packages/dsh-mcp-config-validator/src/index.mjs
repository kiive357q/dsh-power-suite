import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { auditMcpConfig } from './mcp-core.mjs';

export const name = 'mcp-config-validator';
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
    path: '/mcp-lint-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/mcp-lint-api'.length) || '/';
        if (req.method === 'POST' && sub === '/audit') {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, ...auditMcpConfig(body.json ?? '{}') });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'mcp-config-validator: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'mcp-lint',
      description: 'Validate a local MCP config JSON file without echoing raw secrets (zero tokens)',
      input: { hint: '<mcp_config.json>' },
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? '').trim();
        if (!file) return { kind: 'error', text: 'Usage: /mcp-lint <mcp_config.json>' };
        try {
          const raw = await readFile(resolve(file), 'utf8');
          const r = auditMcpConfig(raw);
          const lines = [
            `MCP Config Audit: ${r.score}/100 | Servers: ${r.serverCount} (${r.servers.map((s) => `${s.name}[${s.transport}]`).join(', ')})`,
            ...r.findings.map((f) => `  [${f.severity.toUpperCase()}] ${f.rule}: ${f.message}`),
          ];
          return { kind: r.findings.some((f) => f.severity === 'error') ? 'error' : 'success', text: lines.join('\n') };
        } catch (err) {
          return { kind: 'error', text: `MCP lint error: ${err.message}` };
        }
      },
    }), 'mcp-config-validator: /mcp-lint');
  });
}

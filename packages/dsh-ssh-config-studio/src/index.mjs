import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { auditSshConfig, buildSshTunnelCmd } from './ssh-core.mjs';

export const name = 'ssh-config-studio';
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
    path: '/ssh-studio-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/ssh-studio-api'.length) || '/';
        if (req.method === 'POST' && sub === '/audit') {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, ...auditSshConfig(body.config ?? '') });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'ssh-config-studio: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'ssh-audit',
      description: 'Audit a local OpenSSH config file for MITM, ForwardAgent & duplicate alias issues (zero tokens)',
      input: { hint: '<ssh-config-file>' },
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? '').trim();
        if (!file) return { kind: 'error', text: 'Usage: /ssh-audit <path-to-ssh-config>' };
        try {
          const raw = await readFile(resolve(file), 'utf8');
          const r = auditSshConfig(raw);
          const lines = [
            `SSH Config Score: ${r.score}/100 | Host Blocks: ${r.hostCount} | Findings: ${r.findings.length}`,
            ...r.findings.slice(0, 15).map((f) => `  [${f.severity.toUpperCase()}] L${f.line} ${f.rule}: ${f.message}`),
          ];
          return { kind: r.findings.some((f) => f.severity === 'error') ? 'error' : 'success', text: lines.join('\n') };
        } catch (err) {
          return { kind: 'error', text: `SSH audit error: ${err.message}` };
        }
      },
    }), 'ssh-config-studio: /ssh-audit');

    cmdCtx.effect(() => commands.register({
      name: 'ssh-tunnel',
      description: 'Generate a safe keepalive SSH local port-forwarding command offline (zero tokens)',
      input: { hint: '<localPort> <targetHost:port> <jumpHost>' },
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        if (parts.length < 3) return { kind: 'error', text: 'Usage: /ssh-tunnel 15432 127.0.0.1:5432 prod-bastion' };
        return { kind: 'success', text: buildSshTunnelCmd({ localPort: parts[0], target: parts[1], jumpHost: parts[2] }) };
      },
    }), 'ssh-config-studio: /ssh-tunnel');
  });
}

import { generateCaddyfile, generateNginxConfig } from './proxy-core.mjs';

export const name = 'nginx-caddy-gen';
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

async function readJsonBody(req, maxBytes = 64 * 1024) {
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
    path: '/proxy-gen-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/proxy-gen-api'.length) || '/';
        if (req.method === 'POST' && sub === '/generate') {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, nginx: generateNginxConfig(body), caddy: generateCaddyfile(body) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'nginx-caddy-gen: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'nginx-proxy',
      description: 'Generate a TLS + WebSocket + SSE-ready Nginx reverse proxy config offline (zero tokens)',
      input: { hint: '<domain> <upstream-url>' },
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        if (parts.length < 2) return { kind: 'error', text: 'Usage: /nginx-proxy api.example.com http://127.0.0.1:4000' };
        return { kind: 'success', text: generateNginxConfig({ domain: parts[0], upstream: parts[1] }) };
      },
    }), 'nginx-caddy-gen: /nginx-proxy');

    cmdCtx.effect(() => commands.register({
      name: 'caddy-proxy',
      description: 'Generate a hardened Caddyfile reverse proxy with SSE unbuffered flush offline (zero tokens)',
      input: { hint: '<domain> <upstream-host-port>' },
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        if (parts.length < 2) return { kind: 'error', text: 'Usage: /caddy-proxy api.example.com 127.0.0.1:4000' };
        return { kind: 'success', text: generateCaddyfile({ domain: parts[0], upstream: parts[1] }) };
      },
    }), 'nginx-caddy-gen: /caddy-proxy');
  });
}

import { calculateCidr, parseChmod } from './netperm-core.mjs';

export const name = 'chmod-cidr-lab';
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
    path: '/netperm-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/netperm-api'.length) || '/';
        if (req.method === 'GET' && sub === '/cidr') {
          sendJson(res, 200, { ok: true, ...calculateCidr(url.searchParams.get('cidr') || '192.168.1.0/24', url.searchParams.get('ip') || '') });
          return;
        }
        if (req.method === 'GET' && sub === '/chmod') {
          sendJson(res, 200, { ok: true, ...parseChmod(url.searchParams.get('mode') || '755') });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'chmod-cidr-lab: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'cidr',
      description: 'Calculate IPv4 CIDR subnet mask, range, hosts & optional IP membership: /cidr 10.0.0.0/24 [ip]',
      input: { hint: '<ip/prefix> [test-ip]' },
      handler: async (inv) => {
        const [cidr, ip = ''] = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        if (!cidr) return { kind: 'error', text: 'Usage: /cidr <192.168.1.0/24> [test-ip]' };
        try {
          const r = calculateCidr(cidr, ip);
          const extra = r.containsTestIp !== null ? `\nContains ${ip}: ${r.containsTestIp ? 'YES' : 'NO'}` : '';
          return {
            kind: 'success',
            text: `${r.cidr} · Mask ${r.netmask}\nRange: ${r.firstUsable} – ${r.lastUsable} (${r.usableHosts.toLocaleString()} usable / ${r.totalAddresses.toLocaleString()} total)\nBroadcast: ${r.broadcast}${extra}`,
          };
        } catch (err) {
          return { kind: 'error', text: err.message };
        }
      },
    }), 'chmod-cidr-lab: /cidr');

    cmdCtx.effect(() => commands.register({
      name: 'chmod',
      description: 'Convert Unix chmod between octal (755) and symbolic (rwxr-xr-x) offline (zero tokens)',
      input: { hint: '<755|rwxr-xr-x>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '').trim();
        if (!raw) return { kind: 'error', text: 'Usage: /chmod <755 | rwxr-xr-x>' };
        try {
          const r = parseChmod(raw);
          return { kind: 'success', text: `Octal: ${r.octal} (${r.octal4}) · Symbolic: ${r.symbolic} · Cmd: ${r.command}` };
        } catch (err) {
          return { kind: 'error', text: err.message };
        }
      },
    }), 'chmod-cidr-lab: /chmod');
  });
}

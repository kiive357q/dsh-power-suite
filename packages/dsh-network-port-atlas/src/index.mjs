import { buildFirewallRules, searchPorts } from './ports-core.mjs';

export const name = 'network-port-atlas';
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
    path: '/port-atlas-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/port-atlas-api'.length) || '/';
        if (req.method === 'GET' && sub === '/search') {
          sendJson(res, 200, { ok: true, results: searchPorts(url.searchParams.get('q') || '') });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'network-port-atlas: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'port-info',
      description: 'Lookup standard developer, database, cloud & local AI ports offline (zero tokens)',
      input: { hint: '<port-or-keyword>' },
      handler: async (inv) => {
        const q = String(inv?.rawInput ?? '').trim();
        const hits = searchPorts(q);
        if (!hits.length) return { kind: 'error', text: `No standard port entry matched "${q}".` };
        const lines = hits.slice(0, 15).map((p) => `:${String(p.port).padEnd(6)} [${p.category}/${p.proto}] ${p.service} — ${p.note}`);
        return { kind: 'success', text: lines.join('\n') };
      },
    }), 'network-port-atlas: /port-info');

    cmdCtx.effect(() => commands.register({
      name: 'fw-rule',
      description: 'Generate Linux UFW, Windows PowerShell firewall & port-owner diagnostic commands (zero tokens)',
      input: { hint: '<port> [proto=tcp] [sourceCidr=0.0.0.0/0]' },
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        if (!parts.length) return { kind: 'error', text: 'Usage: /fw-rule 8000 tcp 192.168.1.0/24' };
        const r = buildFirewallRules(parts[0], { proto: parts[1] || 'tcp', sourceCidr: parts[2] || '0.0.0.0/0' });
        return {
          kind: 'success',
          text: `UFW:\n  ${r.ufw}\nPowerShell:\n  ${r.powershell}\nInspect Listener:\n  Win:  ${r.inspectWin}\n  Unix: ${r.inspectUnix}`,
        };
      },
    }), 'network-port-atlas: /fw-rule');
  });
}

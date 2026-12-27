import { auditSpfRecord, buildDmarcRecord } from './dns-core.mjs';

export const name = 'dns-spf-dmarc-lab';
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
    path: '/dns-auth-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/dns-auth-api'.length) || '/';
        if (req.method === 'GET' && sub === '/spf') {
          sendJson(res, 200, { ok: true, ...auditSpfRecord(url.searchParams.get('txt') || '') });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'dns-spf-dmarc-lab: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'spf-check',
      description: 'Validate an SPF DNS TXT record against RFC 7208 10-lookup & +all rules offline (zero tokens)',
      input: { hint: '<v=spf1 ...>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '').trim();
        if (!raw) return { kind: 'error', text: 'Usage: /spf-check v=spf1 include:_spf.google.com ~all' };
        const r = auditSpfRecord(raw);
        const lines = [
          `SPF Status: ${r.valid ? 'VALID' : 'ERROR'} | Direct DNS Lookups: ${r.directLookups}/10`,
          ...r.findings.map((f) => `  [${f.severity.toUpperCase()}] ${f.rule}: ${f.message}`),
        ];
        return { kind: r.valid ? 'success' : 'error', text: lines.join('\n') };
      },
    }), 'dns-spf-dmarc-lab: /spf-check');

    cmdCtx.effect(() => commands.register({
      name: 'dmarc-gen',
      description: 'Generate DMARC & CAA DNS zone records offline (zero tokens)',
      input: { hint: '<domain> <ruaEmail> [policy=quarantine|reject|none]' },
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        if (parts.length < 2) return { kind: 'error', text: 'Usage: /dmarc-gen example.com dmarc@example.com reject' };
        const r = buildDmarcRecord({ domain: parts[0], rua: parts[1], policy: parts[2] || 'quarantine' });
        return { kind: 'success', text: `${r.zoneLine}\n${r.caaLine}` };
      },
    }), 'dns-spf-dmarc-lab: /dmarc-gen');
  });
}

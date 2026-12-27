import { auditWorkspaceLicenses } from './license-core.mjs';

export const name = 'dep-license-audit';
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
  const defaultCwd = () => process.env.DSH_LICENSE_CWD || process.cwd();

  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/license-audit-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/license-audit-api'.length) || '/';
        if (req.method === 'GET' && sub === '/audit') {
          const cwd = url.searchParams.get('cwd') || defaultCwd();
          sendJson(res, 200, await auditWorkspaceLicenses(cwd));
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'dep-license-audit: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'license-audit',
      description: 'Audit direct package.json dependencies & SPDX licenses offline (zero tokens)',
      input: { hint: '[workspace-dir]' },
      handler: async (inv) => {
        const dir = String(inv?.rawInput ?? '').trim() || defaultCwd();
        try {
          const r = await auditWorkspaceLicenses(dir);
          return { kind: r.countsByRisk.strong_copyleft > 0 ? 'error' : 'success', text: r.markdown.slice(0, 3200) };
        } catch (err) {
          return { kind: 'error', text: `License audit error: ${err.message}` };
        }
      },
    }), 'dep-license-audit: /license-audit');
  });
}

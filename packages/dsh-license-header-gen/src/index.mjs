import { renderLicenseBundle, SPDX_CATALOG } from './spdx-core.mjs';

export const name = 'license-header-gen';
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
    path: '/spdx-gen-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/spdx-gen-api'.length) || '/';
        if (req.method === 'GET' && sub === '/render') {
          const id = url.searchParams.get('id') || 'MIT';
          const holder = url.searchParams.get('holder') || 'Contributors';
          const year = url.searchParams.get('year') || String(new Date().getUTCFullYear());
          const commentStyle = url.searchParams.get('style') || '//';
          sendJson(res, 200, { ok: true, ...renderLicenseBundle(id, { year, holder, commentStyle }), available: Object.keys(SPDX_CATALOG) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'license-header-gen: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'spdx',
      description: 'Generate SPDX source header & LICENSE text offline (MIT, Apache-2.0, BSD-3-Clause, ISC, MPL-2.0, GPL-3.0-only, zero tokens)',
      input: { hint: '<spdx-id> [holder] [year]' },
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        const id = parts[0] || 'MIT';
        const year = parts[2] || String(new Date().getUTCFullYear());
        const holder = parts[1] || 'Contributors';
        try {
          const b = renderLicenseBundle(id, { year, holder });
          return {
            kind: 'success',
            text: `${b.id} (${b.category}, patentGrant=${b.patentGrant})\n\nSource Header:\n${b.header}\n\nLICENSE:\n${b.licenseText}`,
          };
        } catch (err) {
          return { kind: 'error', text: err.message };
        }
      },
    }), 'license-header-gen: /spdx');
  });
}

import { computeFluidClamp, convertPxRem, generateLayoutCode } from './csslab-core.mjs';

export const name = 'css-layout-clamp';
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
    path: '/css-lab-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/css-lab-api'.length) || '/';
        if (req.method === 'GET' && sub === '/clamp') {
          sendJson(res, 200, {
            ok: true,
            ...computeFluidClamp({
              minPx: url.searchParams.get('min') || 16,
              maxPx: url.searchParams.get('max') || 32,
              minVw: url.searchParams.get('minVw') || 375,
              maxVw: url.searchParams.get('maxVw') || 1440,
            }),
          });
          return;
        }
        if (req.method === 'GET' && sub === '/layout') {
          sendJson(res, 200, { ok: true, ...generateLayoutCode({ mode: url.searchParams.get('mode') || 'grid' }) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'css-layout-clamp: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'css-clamp',
      description: 'Calculate a responsive CSS clamp() fluid sizing expression offline (zero tokens)',
      input: { hint: '<minPx> <maxPx> [minVw=375] [maxVw=1440]' },
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        if (parts.length < 2) return { kind: 'error', text: 'Usage: /css-clamp <minPx> <maxPx> [minVw=375] [maxVw=1440]' };
        try {
          const r = computeFluidClamp({
            minPx: parts[0],
            maxPx: parts[1],
            minVw: parts[2] || 375,
            maxVw: parts[3] || 1440,
          });
          return { kind: 'success', text: r.expression };
        } catch (err) {
          return { kind: 'error', text: err.message };
        }
      },
    }), 'css-layout-clamp: /css-clamp');

    cmdCtx.effect(() => commands.register({
      name: 'px-rem',
      description: 'Convert px to rem/em and Tailwind spacing utility offline (zero tokens)',
      input: { hint: '<px> [rootPx=16]' },
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        if (!parts.length) return { kind: 'error', text: 'Usage: /px-rem 24 [16]' };
        try {
          const r = convertPxRem(parts[0], parts[1] || 16);
          return { kind: 'success', text: `${r.px}px = ${r.rem} (${r.em}) | Tailwind: ${r.tailwindSpacing}` };
        } catch (err) {
          return { kind: 'error', text: err.message };
        }
      },
    }), 'css-layout-clamp: /px-rem');
  });
}

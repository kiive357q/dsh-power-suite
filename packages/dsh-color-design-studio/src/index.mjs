import { checkContrast, generateTonalScale } from './color-core.mjs';

export const name = 'color-design-studio';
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
    path: '/color-studio-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/color-studio-api'.length) || '/';
        if (req.method === 'GET' && sub === '/contrast') {
          const fg = url.searchParams.get('fg') || '#e6edf8';
          const bg = url.searchParams.get('bg') || '#0f1624';
          sendJson(res, 200, { ok: true, ...checkContrast(fg, bg) });
          return;
        }
        if (req.method === 'GET' && sub === '/palette') {
          const hex = url.searchParams.get('hex') || '#3b82f6';
          const prefix = url.searchParams.get('prefix') || 'brand';
          sendJson(res, 200, { ok: true, ...generateTonalScale(hex, prefix) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'color-design-studio: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'contrast',
      description: 'Check WCAG 2.1 AA/AAA color contrast ratio offline: /contrast #ffffff #1e293b',
      input: { hint: '<#fg> <#bg>' },
      handler: async (inv) => {
        const [fg, bg] = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        if (!fg || !bg) return { kind: 'error', text: 'Usage: /contrast <#fg-hex> <#bg-hex>' };
        try {
          const c = checkContrast(fg, bg);
          return {
            kind: 'success',
            text: `Contrast ${c.fg} on ${c.bg}: ${c.ratio}:1 | AA Normal: ${c.aaNormal ? 'PASS' : 'FAIL'} | AA Large: ${c.aaLarge ? 'PASS' : 'FAIL'} | AAA Normal: ${c.aaaNormal ? 'PASS' : 'FAIL'}`,
          };
        } catch (err) {
          return { kind: 'error', text: err.message };
        }
      },
    }), 'color-design-studio: /contrast');

    cmdCtx.effect(() => commands.register({
      name: 'palette',
      description: 'Generate an 11-step CSS variable tonal scale from a HEX color: /palette #3b82f6 [prefix]',
      input: { hint: '<#hex> [prefix]' },
      handler: async (inv) => {
        const [hex, prefix = 'brand'] = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        if (!hex) return { kind: 'error', text: 'Usage: /palette <#hex> [prefix]' };
        try {
          const p = generateTonalScale(hex, prefix);
          return { kind: 'success', text: p.cssVars };
        } catch (err) {
          return { kind: 'error', text: err.message };
        }
      },
    }), 'color-design-studio: /palette');
  });
}

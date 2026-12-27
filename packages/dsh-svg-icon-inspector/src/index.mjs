import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { sanitizeAndOptimizeSvg, svgToDataUri, svgToReactJsx } from './svg-core.mjs';

export const name = 'svg-icon-inspector';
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
    path: '/svg-lab-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/svg-lab-api'.length) || '/';
        if (req.method === 'GET' && sub === '/read') {
          const file = url.searchParams.get('file') || '';
          if (!file.trim()) {
            sendJson(res, 400, { ok: false, error: 'file parameter required' });
            return;
          }
          const raw = await readFile(resolve(file), 'utf8');
          const resObj = sanitizeAndOptimizeSvg(raw);
          sendJson(res, 200, { ...resObj, raw, jsx: svgToReactJsx(raw), dataUri: svgToDataUri(raw) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'svg-icon-inspector: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'svg-clean',
      description: 'Sanitize and minify a local .svg file (strips scripts/event handlers, zero tokens)',
      input: { hint: '<file.svg>' },
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? '').trim();
        if (!file) return { kind: 'error', text: 'Usage: /svg-clean <path-to-file.svg>' };
        try {
          const out = sanitizeAndOptimizeSvg(await readFile(resolve(file), 'utf8'));
          return {
            kind: 'success',
            text: `Cleaned (${out.origBytes}B -> ${out.cleanBytes}B, -${out.savedPct}% · warnings=${out.warnings.length}):\n${out.svg}`,
          };
        } catch (err) {
          return { kind: 'error', text: `SVG clean error: ${err.message}` };
        }
      },
    }), 'svg-icon-inspector: /svg-clean');

    cmdCtx.effect(() => commands.register({
      name: 'svg-jsx',
      description: 'Convert a local .svg file to a sanitized React JSX icon component (zero tokens)',
      input: { hint: '<file.svg> [ComponentName]' },
      handler: async (inv) => {
        const [file, comp = 'CustomIcon'] = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        if (!file) return { kind: 'error', text: 'Usage: /svg-jsx <file.svg> [ComponentName]' };
        try {
          const raw = await readFile(resolve(file), 'utf8');
          return { kind: 'success', text: svgToReactJsx(raw, comp) };
        } catch (err) {
          return { kind: 'error', text: `SVG JSX error: ${err.message}` };
        }
      },
    }), 'svg-icon-inspector: /svg-jsx');
  });
}

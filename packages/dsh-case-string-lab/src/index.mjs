import { convertAllCases, transformLines } from './case-core.mjs';

export const name = 'case-string-lab';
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
    path: '/case-lab-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/case-lab-api'.length) || '/';
        if (req.method === 'POST' && sub === '/convert') {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, cases: convertAllCases(body.text ?? '') });
          return;
        }
        if (req.method === 'POST' && sub === '/lines') {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, ...transformLines(body.text ?? '', body) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'case-string-lab: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'case',
      description: 'Convert an identifier into camelCase, PascalCase, snake_case, SCREAMING_SNAKE, kebab-case & dot.case (zero tokens)',
      input: { hint: '<identifier>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '').trim();
        if (!raw) return { kind: 'error', text: 'Usage: /case HTTPResponseParser' };
        const c = convertAllCases(raw);
        const lines = Object.entries(c)
          .filter(([k]) => k !== 'words')
          .map(([k, v]) => `${k.padEnd(22)} ${v}`);
        return { kind: 'success', text: lines.join('\n') };
      },
    }), 'case-string-lab: /case');

    cmdCtx.effect(() => commands.register({
      name: 'dedupe-lines',
      description: 'Trim, deduplicate & sort a comma/newline separated list offline (zero tokens)',
      input: { hint: '<items>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '').replace(/,/g, '\n');
        if (!raw.trim()) return { kind: 'error', text: 'Usage: /dedupe-lines b, a, b, c' };
        const r = transformLines(raw, { trim: true, removeEmpty: true, dedupe: true, sort: 'asc' });
        return { kind: 'success', text: `Unique sorted (${r.finalCount}, removed ${r.removed}):\n${r.output}` };
      },
    }), 'case-string-lab: /dedupe-lines');
  });
}

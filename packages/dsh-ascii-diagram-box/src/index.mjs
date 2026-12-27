import { renderBox, renderBoxTable, renderFlow, renderPathTree } from './ascii-core.mjs';

export const name = 'ascii-diagram-box';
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

async function readJsonBody(req, maxBytes = 128 * 1024) {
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
    path: '/ascii-box-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/ascii-box-api'.length) || '/';
        if (req.method === 'POST' && sub === '/render') {
          const body = await readJsonBody(req);
          const mode = body.mode || 'box';
          let output = '';
          if (mode === 'flow') output = renderFlow(body.input ?? '', { style: body.style, direction: body.direction });
          else if (mode === 'tree') output = renderPathTree(body.input ?? '');
          else if (mode === 'table') output = renderBoxTable(body.input ?? '', { style: body.style });
          else output = renderBox(body.input ?? '', { style: body.style, title: body.title });
          sendJson(res, 200, { ok: true, mode, output });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'ascii-diagram-box: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'ascii-box',
      description: 'Wrap text in a CJK-aware rounded Unicode box for PRs & comments (zero tokens)',
      input: { hint: '<text>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '').trim();
        if (!raw) return { kind: 'error', text: 'Usage: /ascii-box <text>' };
        return { kind: 'success', text: renderBox(raw.replace(/\\n/g, '\n'), { style: 'rounded' }) };
      },
    }), 'ascii-diagram-box: /ascii-box');

    cmdCtx.effect(() => commands.register({
      name: 'ascii-flow',
      description: 'Render an inline box flow diagram from "A -> B -> C" (zero tokens)',
      input: { hint: '<Step1 -> Step2 -> Step3>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '').trim();
        if (!raw) return { kind: 'error', text: 'Usage: /ascii-flow Client -> Gateway -> Worker' };
        return { kind: 'success', text: renderFlow(raw, { style: 'rounded', direction: 'horizontal' }) };
      },
    }), 'ascii-diagram-box: /ascii-flow');
  });
}

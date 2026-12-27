import { DIAGRAM_TEMPLATES, lintMermaid, renderOfflineSvg } from './mermaid-core.mjs';

export const name = 'mermaid-studio';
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
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    const err = new Error('Invalid JSON');
    err.status = 400;
    throw err;
  }
}

export async function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/mermaid-studio-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/mermaid-studio-api'.length) || '/';
        if (req.method === 'GET' && sub === '/templates') {
          sendJson(res, 200, { ok: true, templates: DIAGRAM_TEMPLATES });
          return;
        }
        if (req.method === 'POST' && sub === '/lint') {
          const body = await readJsonBody(req);
          const lint = lintMermaid(body.code);
          const rendered = renderOfflineSvg(body.code);
          sendJson(res, 200, { ...lint, svg: rendered.svg });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'mermaid-studio: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'mermaid-check',
      description: 'Validate Mermaid diagram syntax & catch unquoted labels or unbalanced subgraphs (zero tokens)',
      input: { hint: '<mermaid-code>' },
      handler: async (inv) => {
        const code = String(inv?.rawInput ?? '').trim();
        if (!code) return { kind: 'error', text: 'Usage: /mermaid-check flowchart LR\\nA --> B' };
        const res = lintMermaid(code);
        const notes = [
          ...res.errors.map((e) => `ERROR L${e.line}: ${e.message}`),
          ...res.warnings.map((w) => `WARN L${w.line}: ${w.message}`),
        ];
        if (res.ok && !notes.length) return { kind: 'success', text: `Mermaid valid (${res.diagramType}), 0 warnings.` };
        return { kind: res.ok ? 'success' : 'error', text: notes.join('\n') };
      },
    }), 'mermaid-studio: /mermaid-check');
  });
}

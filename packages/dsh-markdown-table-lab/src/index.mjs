import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { formatMarkdownTable, parseMarkdownTable, tableToJson, tableToLatexBooktabs } from './mdtbl-core.mjs';

export const name = 'markdown-table-lab';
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
    path: '/md-table-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/md-table-api'.length) || '/';
        if (req.method === 'POST' && sub === '/convert') {
          const body = await readJsonBody(req);
          const tbl = parseMarkdownTable(body.markdown ?? '');
          sendJson(res, 200, {
            ok: true,
            formatted: formatMarkdownTable(tbl),
            latex: tableToLatexBooktabs(tbl),
            json: tableToJson(tbl),
          });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'markdown-table-lab: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'md-table-fmt',
      description: 'Format & CJK-align a Markdown table from a local file offline (zero tokens)',
      input: { hint: '<file.md>' },
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? '').trim();
        if (!file) return { kind: 'error', text: 'Usage: /md-table-fmt <file.md>' };
        try {
          const raw = await readFile(resolve(file), 'utf8');
          const tbl = parseMarkdownTable(raw);
          return { kind: 'success', text: formatMarkdownTable(tbl) };
        } catch (err) {
          return { kind: 'error', text: `Markdown table error: ${err.message}` };
        }
      },
    }), 'markdown-table-lab: /md-table-fmt');

    cmdCtx.effect(() => commands.register({
      name: 'md-table-latex',
      description: 'Convert a local Markdown table into an academic LaTeX booktabs tabular environment (zero tokens)',
      input: { hint: '<file.md>' },
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? '').trim();
        if (!file) return { kind: 'error', text: 'Usage: /md-table-latex <file.md>' };
        try {
          const raw = await readFile(resolve(file), 'utf8');
          const tbl = parseMarkdownTable(raw);
          return { kind: 'success', text: tableToLatexBooktabs(tbl) };
        } catch (err) {
          return { kind: 'error', text: `LaTeX convert error: ${err.message}` };
        }
      },
    }), 'markdown-table-lab: /md-table-latex');
  });
}

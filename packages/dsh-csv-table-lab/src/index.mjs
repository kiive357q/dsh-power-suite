import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { csvToJsonObjects, csvToMarkdown, parseCsv, profileColumns } from './csv-core.mjs';

export const name = 'csv-table-lab';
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
    path: '/csv-lab-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/csv-lab-api'.length) || '/';
        if (req.method === 'GET' && sub === '/read') {
          const file = url.searchParams.get('file') || '';
          if (!file.trim()) {
            sendJson(res, 400, { ok: false, error: 'file parameter required' });
            return;
          }
          const abs = resolve(file);
          const content = await readFile(abs, 'utf8');
          if (content.length > 1024 * 1024) {
            sendJson(res, 413, { ok: false, error: 'CSV exceeds 1MB preview limit' });
            return;
          }
          const parsed = parseCsv(content);
          sendJson(res, 200, {
            ok: true,
            file: abs,
            raw: content,
            rowCount: parsed.rows.length,
            headers: parsed.headers,
            profile: profileColumns(parsed),
          });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'csv-table-lab: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'csv-md',
      description: 'Convert a local CSV/TSV file (first 30 rows) into a Markdown table (zero tokens)',
      input: { hint: '<file.csv>' },
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? '').trim();
        if (!file) return { kind: 'error', text: 'Usage: /csv-md <path-to-csv>' };
        try {
          const parsed = parseCsv(await readFile(resolve(file), 'utf8'));
          return { kind: 'success', text: csvToMarkdown(parsed, 30) };
        } catch (err) {
          return { kind: 'error', text: `CSV error: ${err.message}` };
        }
      },
    }), 'csv-table-lab: /csv-md');

    cmdCtx.effect(() => commands.register({
      name: 'csv-stats',
      description: 'Compute column types, nulls, min/max/mean/sum of a local CSV/TSV file (zero tokens)',
      input: { hint: '<file.csv>' },
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? '').trim();
        if (!file) return { kind: 'error', text: 'Usage: /csv-stats <path-to-csv>' };
        try {
          const parsed = parseCsv(await readFile(resolve(file), 'utf8'));
          const prof = profileColumns(parsed);
          const rows = prof.map((c) =>
            c.type === 'number'
              ? `• ${c.name} [num]: n=${c.count} min=${c.min} max=${c.max} mean=${c.mean} sum=${c.sum}`
              : `• ${c.name} [str]: n=${c.count} unique=${c.unique} nulls=${c.nulls}`,
          );
          return { kind: 'success', text: `CSV Profile (${parsed.rows.length} rows, ${parsed.headers.length} cols):\n${rows.join('\n')}` };
        } catch (err) {
          return { kind: 'error', text: `CSV stats error: ${err.message}` };
        }
      },
    }), 'csv-table-lab: /csv-stats');
  });
}

export { csvToJsonObjects };

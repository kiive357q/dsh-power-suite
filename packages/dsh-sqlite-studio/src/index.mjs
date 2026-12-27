import { inspectSchema, rowsToMarkdown, runReadOnlyQuery } from './sqlite-core.mjs';

export const name = 'sqlite-studio';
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
    path: '/sqlite-studio-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/sqlite-studio-api'.length) || '/';

        if (req.method === 'GET' && sub === '/schema') {
          const db = url.searchParams.get('db') || process.env.DSH_SQLITE_DEFAULT_DB || '';
          sendJson(res, 200, await inspectSchema(db));
          return;
        }
        if (req.method === 'POST' && sub === '/query') {
          const body = await readJsonBody(req);
          const db = body.db || process.env.DSH_SQLITE_DEFAULT_DB || '';
          const result = await runReadOnlyQuery(db, body.sql, { limit: body.limit });
          sendJson(res, 200, { ...result, markdown: rowsToMarkdown(result.columns, result.rows) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'sqlite-studio: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'sqlite-schema',
      description: 'Inspect tables, row counts, and columns of a local SQLite DB (zero tokens)',
      input: { hint: '<db-path>' },
      handler: async (inv) => {
        const db = String(inv?.rawInput ?? '').trim() || process.env.DSH_SQLITE_DEFAULT_DB || '';
        if (!db) return { kind: 'error', text: 'Usage: /sqlite-schema <path/to/file.db>' };
        try {
          const res = await inspectSchema(db);
          const lines = res.tables.map((t) => `• ${t.name} (${t.type}, ${t.rowCount ?? '?'} rows): ${t.columns.map((c) => c.name).join(', ')}`);
          return { kind: 'success', text: `SQLite Schema (${res.tableCount} tables, ${res.indexCount} indexes):\n${lines.join('\n') || '(empty)'}` };
        } catch (err) {
          return { kind: 'error', text: `SQLite schema error: ${err.message}` };
        }
      },
    }), 'sqlite-studio: /sqlite-schema');

    cmdCtx.effect(() => commands.register({
      name: 'sql',
      description: 'Run a read-only SQL query: /sql <db-path> :: <SELECT ...>',
      input: { hint: '<db-path> :: <SELECT ...>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '').trim();
        const m = /^(.+?)\s*::\s*([\s\S]+)$/.exec(raw);
        if (!m) return { kind: 'error', text: 'Usage: /sql <path/to/file.db> :: SELECT * FROM table LIMIT 10' };
        try {
          const res = await runReadOnlyQuery(m[1].trim(), m[2].trim(), { limit: 30 });
          return {
            kind: 'success',
            text: `Returned ${res.totalReturned} row(s) in ${res.latencyMs}ms:\n${rowsToMarkdown(res.columns, res.rows, 20)}`,
          };
        } catch (err) {
          return { kind: 'error', text: `SQL query error: ${err.message}` };
        }
      },
    }), 'sqlite-studio: /sql');
  });
}

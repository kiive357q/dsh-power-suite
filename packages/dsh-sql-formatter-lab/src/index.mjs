import { formatSql, lintSql, minifySql } from './sql-core.mjs';

export const name = 'sql-formatter-lab';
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
    path: '/sql-fmt-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/sql-fmt-api'.length) || '/';
        if (req.method === 'POST' && sub === '/analyze') {
          const body = await readJsonBody(req);
          const sql = String(body.sql || '');
          sendJson(res, 200, {
            ok: true,
            formatted: formatSql(sql, { uppercase: body.uppercase !== false }),
            minified: minifySql(sql),
            lint: lintSql(sql),
          });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'sql-formatter-lab: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'sql-fmt',
      description: 'Format a SQL query cleanly offline (zero tokens)',
      input: { hint: '<sql>' },
      handler: async (inv) => {
        const sql = String(inv?.rawInput ?? '').trim();
        if (!sql) return { kind: 'error', text: 'Usage: /sql-fmt select id, name from users where active = 1' };
        return { kind: 'success', text: formatSql(sql) };
      },
    }), 'sql-formatter-lab: /sql-fmt');

    cmdCtx.effect(() => commands.register({
      name: 'sql-lint',
      description: 'Audit a SQL query for destructive DDL or missing WHERE clauses (zero tokens)',
      input: { hint: '<sql>' },
      handler: async (inv) => {
        const sql = String(inv?.rawInput ?? '').trim();
        if (!sql) return { kind: 'error', text: 'Usage: /sql-lint <sql>' };
        const r = lintSql(sql);
        if (!r.findings.length) {
          return { kind: 'success', text: `SQL Lint CLEAN (${r.statementCount} stmt(s) · readOnly=${r.safeForReadOnly}).` };
        }
        const rows = r.findings.map((f) => `• [${f.severity.toUpperCase()}] stmt#${f.stmt} ${f.rule}: ${f.message}`);
        return { kind: r.highRiskCount > 0 ? 'error' : 'success', text: rows.join('\n') };
      },
    }), 'sql-formatter-lab: /sql-lint');
  });
}

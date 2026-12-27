import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { ddlToMermaidErd, ddlToTypeScript, parseSqlDdl } from './ddl-core.mjs';

export const name = 'sql-ddl-erd';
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

async function readJsonBody(req, maxBytes = 512 * 1024) {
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
    path: '/ddl-erd-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/ddl-erd-api'.length) || '/';
        if (req.method === 'POST' && sub === '/parse') {
          const body = await readJsonBody(req);
          const parsed = parseSqlDdl(body.sql ?? '');
          sendJson(res, 200, {
            ok: true,
            parsed,
            mermaid: ddlToMermaidErd(parsed),
            typescript: ddlToTypeScript(parsed),
          });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'sql-ddl-erd: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'ddl-erd',
      description: 'Generate a Mermaid erDiagram & TypeScript DTOs from a local SQL schema file offline (zero tokens)',
      input: { hint: '<schema.sql>' },
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? '').trim();
        if (!file) return { kind: 'error', text: 'Usage: /ddl-erd <schema.sql>' };
        try {
          const sql = await readFile(resolve(file), 'utf8');
          const p = parseSqlDdl(sql);
          if (!p.tables.length) return { kind: 'error', text: 'No CREATE TABLE statements found.' };
          return {
            kind: 'success',
            text: `Parsed ${p.tables.length} table(s), ${p.relations.length} relation(s):\n\n\`\`\`mermaid\n${ddlToMermaidErd(p)}\n\`\`\``,
          };
        } catch (err) {
          return { kind: 'error', text: `DDL parse error: ${err.message}` };
        }
      },
    }), 'sql-ddl-erd: /ddl-erd');
  });
}

import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { generateOperationSkeleton, parseGraphqlSdl } from './gql-core.mjs';

export const name = 'graphql-schema-lab';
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
    path: '/gql-lab-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/gql-lab-api'.length) || '/';
        if (req.method === 'POST' && sub === '/parse') {
          const body = await readJsonBody(req);
          const parsed = parseGraphqlSdl(body.sdl ?? '');
          const sample = parsed.operations.length ? generateOperationSkeleton(parsed, 0) : null;
          sendJson(res, 200, { ok: true, parsed, sample });
          return;
        }
        if (req.method === 'GET' && sub === '/read') {
          const file = url.searchParams.get('file');
          if (!file) {
            sendJson(res, 400, { ok: false, error: 'Missing ?file=' });
            return;
          }
          const sdl = await readFile(resolve(file), 'utf8');
          const parsed = parseGraphqlSdl(sdl);
          sendJson(res, 200, { ok: true, file: resolve(file), sdl, parsed });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'graphql-schema-lab: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'gql-types',
      description: 'Inspect a local GraphQL SDL schema (.graphql/.gql) for types, operations & lint issues (zero tokens)',
      input: { hint: '<schema.graphql>' },
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? '').trim();
        if (!file) return { kind: 'error', text: 'Usage: /gql-types <schema.graphql>' };
        try {
          const sdl = await readFile(resolve(file), 'utf8');
          const p = parseGraphqlSdl(sdl);
          const lines = [
            `GraphQL Schema Summary: types=${p.counts.types}, inputs=${p.counts.inputs}, enums=${p.counts.enums}, interfaces=${p.counts.interfaces}, unions=${p.counts.unions}, ops=${p.counts.operations}`,
          ];
          if (p.operations.length) {
            lines.push('Operations:');
            for (const op of p.operations.slice(0, 20)) {
              const args = op.field.args.map((a) => `${a.name}: ${a.type}`).join(', ');
              lines.push(`  [${op.opKind}] ${op.field.name}(${args}): ${op.field.returnType}`);
            }
          }
          if (p.warnings.length) {
            lines.push(`Warnings (${p.warnings.length}):`);
            for (const w of p.warnings.slice(0, 10)) lines.push(`  ! ${w}`);
          }
          return { kind: 'success', text: lines.join('\n') };
        } catch (err) {
          return { kind: 'error', text: `GraphQL parse error: ${err.message}` };
        }
      },
    }), 'graphql-schema-lab: /gql-types');
  });
}

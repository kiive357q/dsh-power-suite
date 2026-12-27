import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { emitTypeScriptFromProto, parseProtoSchema } from './proto-core.mjs';

export const name = 'protobuf-schema-lab';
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
    path: '/proto-lab-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/proto-lab-api'.length) || '/';
        if (req.method === 'POST' && sub === '/parse') {
          const body = await readJsonBody(req);
          const parsed = parseProtoSchema(body.proto ?? '');
          sendJson(res, 200, { ok: true, parsed, typescript: emitTypeScriptFromProto(parsed) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'protobuf-schema-lab: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'proto-inspect',
      description: 'Inspect a local .proto schema for messages, gRPC RPCs, tag collisions & TypeScript interfaces (zero tokens)',
      input: { hint: '<schema.proto>' },
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? '').trim();
        if (!file) return { kind: 'error', text: 'Usage: /proto-inspect <schema.proto>' };
        try {
          const src = await readFile(resolve(file), 'utf8');
          const p = parseProtoSchema(src);
          const rpcCount = p.services.reduce((a, s) => a + s.rpcs.length, 0);
          const lines = [
            `Protobuf (${p.syntax}${p.package ? `, pkg=${p.package}` : ''}): ${p.messages.length} message(s), ${p.enums.length} enum(s), ${p.services.length} service(s) (${rpcCount} RPCs)`,
          ];
          if (p.warnings.length) {
            lines.push(`Warnings (${p.warnings.length}):`, ...p.warnings.slice(0, 10).map((w) => `  ! ${w}`));
          }
          lines.push('TypeScript:', emitTypeScriptFromProto(p).slice(0, 2200));
          return { kind: p.warnings.length ? 'error' : 'success', text: lines.join('\n') };
        } catch (err) {
          return { kind: 'error', text: `Proto parse error: ${err.message}` };
        }
      },
    }), 'protobuf-schema-lab: /proto-inspect');
  });
}

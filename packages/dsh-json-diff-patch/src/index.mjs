import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { diffJson, toRfc6902Patch } from './jdiff-core.mjs';

export const name = 'json-diff-patch';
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
    path: '/json-diff-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/json-diff-api'.length) || '/';
        if (req.method === 'POST' && sub === '/diff') {
          const body = await readJsonBody(req);
          const left = typeof body.left === 'string' ? JSON.parse(body.left) : body.left;
          const right = typeof body.right === 'string' ? JSON.parse(body.right) : body.right;
          const ops = diffJson(left, right);
          sendJson(res, 200, { ok: true, count: ops.length, ops, patch: toRfc6902Patch(ops) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'json-diff-patch: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'json-diff',
      description: 'Semantic JSON diff of two local JSON files (outputs RFC 6902 Patch, zero tokens)',
      input: { hint: '<fileA.json> <fileB.json>' },
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        if (parts.length < 2) return { kind: 'error', text: 'Usage: /json-diff <fileA.json> <fileB.json>' };
        try {
          const [aRaw, bRaw] = await Promise.all([readFile(resolve(parts[0]), 'utf8'), readFile(resolve(parts[1]), 'utf8')]);
          const ops = diffJson(JSON.parse(aRaw), JSON.parse(bRaw));
          if (!ops.length) return { kind: 'success', text: 'Semantically identical JSON documents (0 changes).' };
          return {
            kind: 'success',
            text: `RFC 6902 JSON Patch (${ops.length} change(s)):\n${JSON.stringify(toRfc6902Patch(ops), null, 2).slice(0, 3000)}`,
          };
        } catch (err) {
          return { kind: 'error', text: `JSON diff error: ${err.message}` };
        }
      },
    }), 'json-diff-patch: /json-diff');
  });
}

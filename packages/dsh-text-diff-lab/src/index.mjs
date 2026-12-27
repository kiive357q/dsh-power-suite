import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { diffLines, formatUnifiedPatch } from './diff-core.mjs';

export const name = 'text-diff-lab';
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
    path: '/text-diff-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/text-diff-api'.length) || '/';
        if (req.method === 'POST' && sub === '/files') {
          const body = await readJsonBody(req);
          const leftPath = resolve(String(body.leftFile || ''));
          const rightPath = resolve(String(body.rightFile || ''));
          const [left, right] = await Promise.all([readFile(leftPath, 'utf8'), readFile(rightPath, 'utf8')]);
          const diff = diffLines(left, right, { ignoreWhitespace: Boolean(body.ignoreWhitespace) });
          sendJson(res, 200, {
            ok: true,
            leftFile: leftPath,
            rightFile: rightPath,
            left,
            right,
            diff,
            patch: formatUnifiedPatch(diff, leftPath, rightPath),
          });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'text-diff-lab: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'text-diff',
      description: 'Compare any two local text files without Git: /text-diff <fileA> <fileB> (zero tokens)',
      input: { hint: '<fileA> <fileB>' },
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        if (parts.length < 2) return { kind: 'error', text: 'Usage: /text-diff <fileA> <fileB>' };
        try {
          const [a, b] = await Promise.all([readFile(resolve(parts[0]), 'utf8'), readFile(resolve(parts[1]), 'utf8')]);
          const d = diffLines(a, b);
          const patch = formatUnifiedPatch(d, parts[0], parts[1]);
          return {
            kind: 'success',
            text: `Similarity: ${d.similarityPct}% (+${d.additions} / -${d.deletions})\n${patch.slice(0, 3000)}`,
          };
        } catch (err) {
          return { kind: 'error', text: `Diff error: ${err.message}` };
        }
      },
    }), 'text-diff-lab: /text-diff');
  });
}

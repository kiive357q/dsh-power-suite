import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chunkDocument } from './rag-core.mjs';

export const name = 'rag-chunking-lab';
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
    path: '/rag-chunk-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/rag-chunk-api'.length) || '/';
        if (req.method === 'POST' && sub === '/chunk') {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, ...chunkDocument(body.text ?? '', body) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'rag-chunking-lab: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'rag-chunks',
      description: 'Simulate RAG chunking on a local Markdown/text file offline (zero tokens)',
      input: { hint: '<file.md> [chunkChars=500] [overlap=60]' },
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        if (!parts.length) return { kind: 'error', text: 'Usage: /rag-chunks <doc.md> [chunkChars=500] [overlap=60]' };
        try {
          const raw = await readFile(resolve(parts[0]), 'utf8');
          const r = chunkDocument(raw, {
            strategy: 'markdown',
            chunkSize: Number(parts[1]) || 500,
            overlap: Number(parts[2] ?? 60),
          });
          const lines = [
            `RAG Chunks (${r.strategy}): ${r.chunkCount} chunk(s) | avg=${r.avgChars} chars (min=${r.minChars}, max=${r.maxChars}) | ~${r.approxTotalTokens} tokens | overlap inflation=${r.inflationPct}%`,
            ...r.chunks.slice(0, 6).map((c) => `  [${c.id}] (${c.chars}c / ~${c.approxTokens}t): ${c.text.replace(/\s+/g, ' ').slice(0, 90)}`),
          ];
          return { kind: 'success', text: lines.join('\n') };
        } catch (err) {
          return { kind: 'error', text: `RAG chunk error: ${err.message}` };
        }
      },
    }), 'rag-chunking-lab: /rag-chunks');
  });
}

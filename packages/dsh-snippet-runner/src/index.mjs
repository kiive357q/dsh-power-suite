import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BUILTIN_SNIPPETS, runJsSandbox } from './sandbox.mjs';

export const name = 'snippet-runner';
export const inject = ['webServer'];

function storeFile() {
  const base = process.env.DSH_HOME ?? fileURLToPath(new URL('../.local-state/', import.meta.url));
  return resolve(join(base, 'customizations', 'snippet-runner', 'snippets.json'));
}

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
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export async function apply(ctx) {
  const file = storeFile();
  let customSnippets = [];

  try {
    const saved = JSON.parse(await readFile(file, 'utf8'));
    if (Array.isArray(saved.snippets)) customSnippets = saved.snippets;
  } catch {}

  const persist = async () => {
    await mkdir(resolve(file, '..'), { recursive: true });
    await writeFile(file, JSON.stringify({ version: 1, snippets: customSnippets }, null, 2), 'utf8');
  };

  const allSnippets = () => [
    ...BUILTIN_SNIPPETS.map((s) => ({ ...s, builtin: true })),
    ...customSnippets.map((s) => ({ ...s, builtin: false })),
  ];

  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/snippet-runner-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/snippet-runner-api'.length) || '/';

        if (req.method === 'GET' && sub === '/snippets') {
          sendJson(res, 200, { ok: true, snippets: allSnippets() });
          return;
        }

        if (req.method === 'POST' && sub === '/snippets') {
          const body = await readJsonBody(req);
          const title = String(body.title || '').trim().slice(0, 64);
          const code = String(body.code || '').trim().slice(0, 32 * 1024);
          if (!title || !code) {
            sendJson(res, 400, { ok: false, error: 'Both title and code are required' });
            return;
          }
          const id = String(body.id || title.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || `snip-${Date.now().toString(36)}`).slice(0, 40);
          const item = { id, title, code, updatedAt: new Date().toISOString() };
          const idx = customSnippets.findIndex((s) => s.id === id);
          if (idx >= 0) customSnippets[idx] = item;
          else customSnippets.unshift(item);
          await persist();
          sendJson(res, 200, { ok: true, snippet: item, snippets: allSnippets() });
          return;
        }

        if (req.method === 'DELETE' && sub === '/snippets') {
          const id = String(url.searchParams.get('id') || '').trim();
          const before = customSnippets.length;
          customSnippets = customSnippets.filter((s) => s.id !== id);
          if (customSnippets.length === before) {
            sendJson(res, 404, { ok: false, error: `Custom snippet "${id}" not found` });
            return;
          }
          await persist();
          sendJson(res, 200, { ok: true, deleted: id, snippets: allSnippets() });
          return;
        }

        if (req.method === 'POST' && sub === '/run') {
          const body = await readJsonBody(req);
          const out = runJsSandbox(body.code, { timeoutMs: body.timeoutMs });
          sendJson(res, 200, out);
          return;
        }

        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'snippet-runner: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'eval-js',
      description: 'Run a JavaScript expression in an isolated Node VM sandbox (no fs/process, 1.2s timeout, zero tokens)',
      input: { hint: '<js expression>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '').trim();
        if (!raw) return { kind: 'error', text: 'Usage: /eval-js 2 ** 16' };
        const res = runJsSandbox(raw, { timeoutMs: 1200 });
        if (!res.ok) return { kind: 'error', text: `Sandbox error (${res.durationMs}ms): ${res.error}` };
        const logLines = res.logs.map((l) => `[${l.level}] ${l.text}`);
        const parts = [...logLines, `=> ${res.result} (${res.durationMs}ms)`];
        return { kind: 'success', text: parts.join('\n') };
      },
    }), 'snippet-runner: /eval-js');

    cmdCtx.effect(() => commands.register({
      name: 'snippets',
      description: 'List saved & built-in JS sandbox snippets (zero tokens)',
      handler: async () => {
        const list = allSnippets();
        const rows = list.map((s) => `• ${s.id}${s.builtin ? '' : ' [saved]'} — ${s.title}`);
        return { kind: 'success', text: `JS Snippets (${list.length}):\n${rows.join('\n')}` };
      },
    }), 'snippet-runner: /snippets');
  });
}

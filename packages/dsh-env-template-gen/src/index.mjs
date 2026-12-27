import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { analyzeDotEnv } from './envgen-core.mjs';

export const name = 'env-template-gen';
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
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export async function apply(ctx) {
  const defaultCwd = () => process.env.DSH_ENV_GEN_CWD || process.cwd();

  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/env-template-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/env-template-api'.length) || '/';

        if (req.method === 'GET' && sub === '/inspect') {
          const dir = resolve(url.searchParams.get('cwd') || defaultCwd());
          const envPath = join(dir, '.env');
          const content = await readFile(envPath, 'utf8');
          sendJson(res, 200, { ok: true, dir, ...analyzeDotEnv(content) });
          return;
        }

        if (req.method === 'POST' && sub === '/write-example') {
          const body = await readJsonBody(req);
          const dir = resolve(String(body.cwd || defaultCwd()));
          const content = await readFile(join(dir, '.env'), 'utf8');
          const analyzed = analyzeDotEnv(content);
          const outPath = join(dir, '.env.example');
          await writeFile(outPath, analyzed.exampleTemplate, 'utf8');
          sendJson(res, 200, { ok: true, written: outPath, totalKeys: analyzed.totalKeys, sensitiveCount: analyzed.sensitiveCount });
          return;
        }

        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'env-template-gen: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'gen-env-example',
      description: 'Generate a zero-leak .env.example preview from a workspace .env file (zero tokens)',
      input: { hint: '[workspace-dir]' },
      handler: async (inv) => {
        const dir = resolve(String(inv?.rawInput ?? '').trim() || defaultCwd());
        try {
          const a = analyzeDotEnv(await readFile(join(dir, '.env'), 'utf8'));
          return {
            kind: 'success',
            text: `Safe .env.example (${a.uniqueKeys} keys, ${a.sensitiveCount} masked secrets, ${a.duplicates.length} duplicates):\n\n${a.exampleTemplate}`,
          };
        } catch (err) {
          return { kind: 'error', text: `Failed to read .env in ${dir}: ${err.message}` };
        }
      },
    }), 'env-template-gen: /gen-env-example');

    cmdCtx.effect(() => commands.register({
      name: 'env-keys',
      description: 'List .env key names, inferred types & duplicate warnings without revealing values (zero tokens)',
      input: { hint: '[workspace-dir]' },
      handler: async (inv) => {
        const dir = resolve(String(inv?.rawInput ?? '').trim() || defaultCwd());
        try {
          const a = analyzeDotEnv(await readFile(join(dir, '.env'), 'utf8'));
          const rows = a.keys.map((k) => `• ${k.key} [${k.kind}${k.sensitive ? ', masked' : ''}] (L${k.line})`);
          const dupNote = a.duplicates.length ? `\nDuplicates: ${a.duplicates.map((d) => `${d.key}(L${d.firstLine},L${d.dupLine})`).join(', ')}` : '';
          return { kind: 'success', text: `Keys (${a.totalKeys}):\n${rows.join('\n')}${dupNote}` };
        } catch (err) {
          return { kind: 'error', text: `Failed to inspect .env: ${err.message}` };
        }
      },
    }), 'env-template-gen: /env-keys');
  });
}

import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { evaluateRubric } from './eval-core.mjs';

export const name = 'prompt-eval-rubric';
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
    path: '/eval-rubric-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/eval-rubric-api'.length) || '/';
        if (req.method === 'POST' && sub === '/score') {
          const body = await readJsonBody(req);
          const rules = typeof body.rules === 'string' ? JSON.parse(body.rules) : body.rules;
          sendJson(res, 200, { ok: true, ...evaluateRubric(body.output ?? '', rules) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'prompt-eval-rubric: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'eval-output',
      description: 'Score an LLM output file against a deterministic JSON rubric offline (zero tokens)',
      input: { hint: '<rubric.json> <output.txt>' },
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        if (parts.length < 2) return { kind: 'error', text: 'Usage: /eval-output <rubric.json> <output.txt>' };
        try {
          const [rRaw, oRaw] = await Promise.all([readFile(resolve(parts[0]), 'utf8'), readFile(resolve(parts[1]), 'utf8')]);
          const rep = evaluateRubric(oRaw, JSON.parse(rRaw));
          return { kind: rep.allPassed ? 'success' : 'error', text: rep.markdown };
        } catch (err) {
          return { kind: 'error', text: `Eval error: ${err.message}` };
        }
      },
    }), 'prompt-eval-rubric: /eval-output');
  });
}

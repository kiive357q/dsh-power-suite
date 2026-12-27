import { readFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { analyzeSourceHealth } from './health-core.mjs';

export const name = 'ast-complexity-scanner';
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
    path: '/code-health-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/code-health-api'.length) || '/';
        if (req.method === 'POST' && sub === '/analyze') {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, ...analyzeSourceHealth(body.code ?? '', body.filename || 'snippet.js') });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'ast-complexity-scanner: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'code-health',
      description: 'Scan a local source file for cyclomatic complexity, nesting depth, SLOC & TODO/FIXME debt (zero tokens)',
      input: { hint: '<source-file>' },
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? '').trim();
        if (!file) return { kind: 'error', text: 'Usage: /code-health <src/app.ts>' };
        try {
          const full = resolve(file);
          const raw = await readFile(full, 'utf8');
          const r = analyzeSourceHealth(raw, basename(full));
          const lines = [
            `Code Health (${r.filename}) [${r.risk.toUpperCase()} RISK]:`,
            `  SLOC=${r.sloc} | Comments=${r.commentLines} | Blanks=${r.blankLines} | Functions~=${r.functionCount}`,
            `  Cyclomatic Complexity=${r.cyclomaticComplexity} (avg ${r.avgComplexityPerFn}/fn) | Max Nesting=${r.maxNesting}`,
            `  Tech Debt Markers (${r.debtCount}): ${r.debtMarkers.slice(0, 6).map((d) => `L${d.line}[${d.tag}]`).join(', ') || 'none'}`,
          ];
          return { kind: 'success', text: lines.join('\n') };
        } catch (err) {
          return { kind: 'error', text: `Code health error: ${err.message}` };
        }
      },
    }), 'ast-complexity-scanner: /code-health');
  });
}

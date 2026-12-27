import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { lintLatexMath } from './latex-core.mjs';

export const name = 'latex-formula-lab';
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

async function readJsonBody(req, maxBytes = 256 * 1024) {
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
    path: '/latex-lab-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/latex-lab-api'.length) || '/';
        if (req.method === 'POST' && sub === '/lint') {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, ...lintLatexMath(body.source ?? '') });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'latex-formula-lab: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'latex-lint',
      description: 'Lint a local .tex or .md file for unbalanced braces, LaTeX environments, \\left/\\right & $ currency collisions (zero tokens)',
      input: { hint: '<file.tex|file.md>' },
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? '').trim();
        if (!file) return { kind: 'error', text: 'Usage: /latex-lint <paper.tex|notes.md>' };
        try {
          const src = await readFile(resolve(file), 'utf8');
          const r = lintLatexMath(src);
          if (!r.issueCount) return { kind: 'success', text: 'LaTeX / Markdown-Math check PASSED (0 issues).' };
          const lines = [
            `LaTeX Lint (${r.issueCount} issue(s)):`,
            ...r.issues.slice(0, 15).map((x) => `  [${x.severity.toUpperCase()}] L${x.line} ${x.rule}: ${x.message}`),
          ];
          return { kind: r.valid ? 'success' : 'error', text: lines.join('\n') };
        } catch (err) {
          return { kind: 'error', text: `LaTeX lint error: ${err.message}` };
        }
      },
    }), 'latex-formula-lab: /latex-lint');
  });
}

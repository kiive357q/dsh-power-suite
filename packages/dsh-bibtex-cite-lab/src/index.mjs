import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { formatCitation, lintBibtex, parseBibtex } from './bib-core.mjs';

export const name = 'bibtex-cite-lab';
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

export async function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/bib-lab-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/bib-lab-api'.length) || '/';
        if (req.method === 'GET' && sub === '/read') {
          const file = url.searchParams.get('file') || '';
          if (!file.trim()) {
            sendJson(res, 400, { ok: false, error: 'file parameter required' });
            return;
          }
          const raw = await readFile(resolve(file), 'utf8');
          const entries = parseBibtex(raw);
          sendJson(res, 200, { ok: true, raw, entries, lint: lintBibtex(entries) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'bibtex-cite-lab: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'bib-check',
      description: 'Lint a local .bib file for duplicate keys & missing required fields (zero tokens)',
      input: { hint: '<file.bib>' },
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? '').trim();
        if (!file) return { kind: 'error', text: 'Usage: /bib-check <path-to-file.bib>' };
        try {
          const entries = parseBibtex(await readFile(resolve(file), 'utf8'));
          const lint = lintBibtex(entries);
          const lines = [
            `BibTeX Audit: ${lint.count} entry(s) · ${lint.duplicateKeys.length} duplicate key(s) · ${lint.warnings.length} warning(s)`,
            ...lint.duplicateKeys.map((k) => `• [DUP] ${k}`),
            ...lint.warnings.slice(0, 20).map((w) => `• [WARN] ${w}`),
          ];
          return { kind: lint.duplicateKeys.length ? 'error' : 'success', text: lines.join('\n') };
        } catch (err) {
          return { kind: 'error', text: `BibTeX read error: ${err.message}` };
        }
      },
    }), 'bibtex-cite-lab: /bib-check');

    cmdCtx.effect(() => commands.register({
      name: 'bib-cite',
      description: 'Format citations from a .bib file: /bib-cite <file.bib> [apa|ieee|gbt] (zero tokens)',
      input: { hint: '<file.bib> [apa|ieee|gbt]' },
      handler: async (inv) => {
        const [file, style = 'apa'] = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        if (!file) return { kind: 'error', text: 'Usage: /bib-cite <file.bib> [apa|ieee|gbt]' };
        try {
          const entries = parseBibtex(await readFile(resolve(file), 'utf8'));
          if (!entries.length) return { kind: 'success', text: 'No BibTeX entries found.' };
          const text = entries.slice(0, 30).map((e, i) => formatCitation(e, style, i + 1)).join('\n');
          return { kind: 'success', text };
        } catch (err) {
          return { kind: 'error', text: `BibTeX format error: ${err.message}` };
        }
      },
    }), 'bibtex-cite-lab: /bib-cite');
  });
}

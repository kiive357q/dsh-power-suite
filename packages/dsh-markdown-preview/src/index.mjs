import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { buildStandaloneHtml, computeDocStats, extractToc, renderMarkdownHtml } from './md-core.mjs';

export const name = 'markdown-preview';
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
    path: '/md-preview-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/md-preview-api'.length) || '/';
        if (req.method === 'GET' && sub === '/read') {
          const file = url.searchParams.get('file') || '';
          if (!file.trim()) {
            sendJson(res, 400, { ok: false, error: 'file parameter required' });
            return;
          }
          const abs = resolve(file);
          const content = await readFile(abs, 'utf8');
          if (content.length > 512 * 1024) {
            sendJson(res, 413, { ok: false, error: 'File exceeds 512KB preview limit' });
            return;
          }
          sendJson(res, 200, {
            ok: true,
            file: abs,
            markdown: content,
            toc: extractToc(content),
            stats: computeDocStats(content),
            html: renderMarkdownHtml(content),
          });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'markdown-preview: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'md-toc',
      description: 'Extract Table of Contents outline from a local Markdown file (zero tokens)',
      input: { hint: '<file.md>' },
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? '').trim();
        if (!file) return { kind: 'error', text: 'Usage: /md-toc <path-to-markdown-file>' };
        try {
          const text = await readFile(resolve(file), 'utf8');
          const toc = extractToc(text);
          if (!toc.length) return { kind: 'success', text: 'No headings found.' };
          const rows = toc.map((h) => `${'  '.repeat(h.level - 1)}- ${h.text} (#${h.slug})`);
          return { kind: 'success', text: `TOC (${toc.length} headings):\n${rows.join('\n')}` };
        } catch (err) {
          return { kind: 'error', text: `Read error: ${err.message}` };
        }
      },
    }), 'markdown-preview: /md-toc');

    cmdCtx.effect(() => commands.register({
      name: 'md-stats',
      description: 'Show word count, CJK count, headings & reading time of a Markdown file (zero tokens)',
      input: { hint: '<file.md>' },
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? '').trim();
        if (!file) return { kind: 'error', text: 'Usage: /md-stats <path-to-markdown-file>' };
        try {
          const text = await readFile(resolve(file), 'utf8');
          const s = computeDocStats(text);
          return {
            kind: 'success',
            text: `${file}: ${s.lines} lines · ${s.words} EN words · ${s.cjk} CJK chars · ${s.headings} headings · ~${s.readingMinutes} min read`,
          };
        } catch (err) {
          return { kind: 'error', text: `Stats error: ${err.message}` };
        }
      },
    }), 'markdown-preview: /md-stats');
  });
}

export { buildStandaloneHtml };

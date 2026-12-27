import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { formatXml, parseXmlTree } from './xml-core.mjs';

export const name = 'xml-html-tree';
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
    path: '/xml-tree-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/xml-tree-api'.length) || '/';
        if (req.method === 'POST' && sub === '/parse') {
          const body = await readJsonBody(req);
          const result = formatXml(body.source ?? '', {
            indent: Number(body.indent ?? 2),
            htmlMode: Boolean(body.htmlMode),
          });
          sendJson(res, 200, { ok: true, ...result });
          return;
        }
        if (req.method === 'GET' && sub === '/read') {
          const file = url.searchParams.get('file');
          if (!file) {
            sendJson(res, 400, { ok: false, error: 'Missing ?file=' });
            return;
          }
          const src = await readFile(resolve(file), 'utf8');
          const htmlMode = /\.html?$/i.test(file);
          sendJson(res, 200, { ok: true, file: resolve(file), ...formatXml(src, { indent: 2, htmlMode }) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'xml-html-tree: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'xml-fmt',
      description: 'Validate and pretty-format a local XML or HTML file offline (zero tokens)',
      input: { hint: '<file.xml|file.html>' },
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? '').trim();
        if (!file) return { kind: 'error', text: 'Usage: /xml-fmt <file.xml>' };
        try {
          const src = await readFile(resolve(file), 'utf8');
          const htmlMode = /\.html?$/i.test(file);
          const res = formatXml(src, { indent: 2, htmlMode });
          const header = res.valid
            ? `Valid (${res.nodeCount} nodes, depth ${res.maxDepth}):`
            : `Errors (${res.errors.length}): ${res.errors.join('; ')}`;
          return { kind: res.valid ? 'success' : 'error', text: `${header}\n${res.formatted.slice(0, 3000)}` };
        } catch (err) {
          return { kind: 'error', text: `XML format error: ${err.message}` };
        }
      },
    }), 'xml-html-tree: /xml-fmt');

    cmdCtx.effect(() => commands.register({
      name: 'xml-stats',
      description: 'Inspect local XML/HTML node count, nesting depth, well-formedness & top tags (zero tokens)',
      input: { hint: '<file.xml|file.html>' },
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? '').trim();
        if (!file) return { kind: 'error', text: 'Usage: /xml-stats <file.xml>' };
        try {
          const src = await readFile(resolve(file), 'utf8');
          const htmlMode = /\.html?$/i.test(file);
          const p = parseXmlTree(src, { htmlMode });
          const topTags = Object.entries(p.tagCounts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 10)
            .map(([k, v]) => `<${k}>: ${v}`)
            .join(', ');
          const lines = [
            `Status: ${p.valid ? 'WELL-FORMED' : `INVALID (${p.errors.length} error(s))`}`,
            `Nodes: ${p.nodeCount} | Max Depth: ${p.maxDepth}`,
            `Top Tags: ${topTags || 'none'}`,
          ];
          if (p.errors.length) lines.push(`Errors: ${p.errors.slice(0, 8).join('; ')}`);
          return { kind: p.valid ? 'success' : 'error', text: lines.join('\n') };
        } catch (err) {
          return { kind: 'error', text: `XML stats error: ${err.message}` };
        }
      },
    }), 'xml-html-tree: /xml-stats');
  });
}

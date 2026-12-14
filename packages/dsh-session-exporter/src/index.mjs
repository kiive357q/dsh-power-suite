import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exportAsHtml, exportAsJson, exportAsMarkdown } from './exporter.mjs';

export const name = 'session-exporter';
export const inject = ['webServer'];

function exportDir() {
  const base = process.env.DSH_HOME ?? fileURLToPath(new URL('../.local-state/', import.meta.url));
  return resolve(join(base, 'customizations', 'session-exporter', 'exports'));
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

async function readJsonBody(req, maxBytes = 4 * 1024 * 1024) {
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
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    const err = new Error('Invalid JSON');
    err.status = 400;
    throw err;
  }
}

export async function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/session-exporter-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/session-exporter-api'.length) || '/';
        if (req.method === 'POST' && sub === '/save') {
          const body = await readJsonBody(req);
          const fmt = ['md', 'html', 'json'].includes(body.format) ? body.format : 'md';
          const opts = {
            title: String(body.title || 'DSH Session Export').slice(0, 120),
            includeTools: Boolean(body.includeTools),
            redact: body.redact !== false,
            theme: body.theme === 'light' ? 'light' : 'dark',
          };
          const content = fmt === 'html'
            ? exportAsHtml(body.entries || [], opts)
            : fmt === 'json'
              ? exportAsJson(body.entries || [], opts)
              : exportAsMarkdown(body.entries || [], opts);
          const slug = opts.title.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'session';
          const dir = exportDir();
          await mkdir(dir, { recursive: true });
          const filename = `${slug}-${Date.now()}.${fmt}`;
          const fullPath = join(dir, filename);
          await writeFile(fullPath, content, 'utf8');
          sendJson(res, 200, { ok: true, filename, path: fullPath, bytes: Buffer.byteLength(content) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'session-exporter: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;
    cmdCtx.effect(() => commands.register({
      name: 'export-dir',
      description: 'Show local folder where exported DSH session transcripts are saved (zero tokens)',
      handler: async () => ({ kind: 'success', text: `Session exports directory: ${exportDir()}` }),
    }), 'session-exporter: /export-dir');
  });
}

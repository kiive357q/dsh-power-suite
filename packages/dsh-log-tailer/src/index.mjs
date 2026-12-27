import { tailLogFile } from './log-core.mjs';

export const name = 'log-tailer';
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
    path: '/log-tailer-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/log-tailer-api'.length) || '/';
        if (req.method === 'GET' && sub === '/tail') {
          const file = url.searchParams.get('file') || '';
          if (!file.trim()) {
            sendJson(res, 400, { ok: false, error: 'Query param "file" is required' });
            return;
          }
          const out = await tailLogFile(file, {
            lines: Number(url.searchParams.get('lines') || '120'),
            level: url.searchParams.get('level') || 'all',
            query: url.searchParams.get('q') || '',
          });
          sendJson(res, 200, out);
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'log-tailer: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'tail-log',
      description: 'Read last N redacted lines of a local log/JSONL file: /tail-log <path> [lines] [error|warn|info]',
      input: { hint: '<file-path> [lines] [level]' },
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        if (!parts.length) return { kind: 'error', text: 'Usage: /tail-log <file-path> [lines] [error|warn|info]' };
        const [file, linesRaw, levelRaw] = parts;
        try {
          const r = await tailLogFile(file, {
            lines: linesRaw ? Number(linesRaw) : 40,
            level: levelRaw || 'all',
          });
          const header = `${r.file} (${r.fileSize}B · err=${r.counts.error} warn=${r.counts.warn} info=${r.counts.info})`;
          const body = r.entries.map((e) => e.text).join('\n') || '(no matching lines)';
          return { kind: 'success', text: `${header}\n${body.slice(0, 3200)}` };
        } catch (err) {
          return { kind: 'error', text: `Tail error: ${err.message}` };
        }
      },
    }), 'log-tailer: /tail-log');
  });
}

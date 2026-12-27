import { encodeDataUri, escapeHtmlEntities, inspectDataUri, toHexDump, unescapeHtmlEntities } from './codec-core.mjs';

export const name = 'base-datauri-codec';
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
    path: '/codec-lab-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/codec-lab-api'.length) || '/';
        if (req.method === 'POST' && sub === '/hexdump') {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, ...toHexDump(body.text ?? '') });
          return;
        }
        if (req.method === 'POST' && sub === '/datauri') {
          const body = await readJsonBody(req);
          if (body.uri) sendJson(res, 200, { ok: true, ...inspectDataUri(body.uri) });
          else sendJson(res, 200, { ok: true, uri: encodeDataUri(body.text ?? '', body.mime, body.base64 !== false) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'base-datauri-codec: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'hexdump',
      description: 'Generate an xxd-style UTF-8 hex + ASCII dump of text offline (zero tokens)',
      input: { hint: '<text>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '');
        if (!raw) return { kind: 'error', text: 'Usage: /hexdump Hello 世界' };
        const r = toHexDump(raw);
        return { kind: 'success', text: `UTF-8 Bytes: ${r.byteLength}\n${r.dump}` };
      },
    }), 'base-datauri-codec: /hexdump');

    cmdCtx.effect(() => commands.register({
      name: 'html-esc',
      description: 'Escape or unescape HTML entities offline (zero tokens)',
      input: { hint: '<html-or-entities>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '');
        if (!raw) return { kind: 'error', text: 'Usage: /html-esc <div class="a">&</div>' };
        return {
          kind: 'success',
          text: `Escaped:\n${escapeHtmlEntities(raw)}\n\nUnescaped:\n${unescapeHtmlEntities(raw)}`,
        };
      },
    }), 'base-datauri-codec: /html-esc');
  });
}

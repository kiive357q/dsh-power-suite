import { generateClientCode, parseCurlCommand } from './curl-core.mjs';

export const name = 'curl-code-converter';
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
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/curl-conv-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/curl-conv-api'.length) || '/';
        if (req.method === 'POST' && sub === '/convert') {
          const body = await readJsonBody(req);
          const parsed = parseCurlCommand(body.curl ?? '');
          const code = generateClientCode(parsed, body.target || 'fetch');
          sendJson(res, 200, { ok: true, parsed, code });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'curl-code-converter: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    const reg = (cmdName, target, desc) => {
      cmdCtx.effect(() => commands.register({
        name: cmdName,
        description: desc,
        input: { hint: '<curl command>' },
        handler: async (inv) => {
          const raw = String(inv?.rawInput ?? '').trim();
          if (!raw) return { kind: 'error', text: `Usage: /${cmdName} curl -X POST https://api.example.com -d '{"ok":true}'` };
          try {
            const parsed = parseCurlCommand(raw);
            return { kind: 'success', text: generateClientCode(parsed, target) };
          } catch (err) {
            return { kind: 'error', text: `cURL parse error: ${err.message}` };
          }
        },
      }), `curl-code-converter: /${cmdName}`);
    };

    reg('curl-fetch', 'fetch', 'Convert a cURL command into JavaScript fetch() code offline (zero tokens)');
    reg('curl-py', 'python', 'Convert a cURL command into Python httpx code offline (zero tokens)');
  });
}

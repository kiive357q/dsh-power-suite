import { computeHashes, generateSecret, transformCodec } from './crypto-core.mjs';

export const name = 'crypto-codec-lab';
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
    path: '/crypto-lab-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/crypto-lab-api'.length) || '/';
        if (req.method === 'POST' && sub === '/hash') {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, ...computeHashes(body.text ?? '', body.hmacSecret ?? '') });
          return;
        }
        if (req.method === 'POST' && sub === '/codec') {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, output: transformCodec(body.text ?? '', body.op) });
          return;
        }
        if (req.method === 'POST' && sub === '/generate') {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, ...generateSecret(body) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'crypto-codec-lab: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'hash',
      description: 'Compute SHA-256 and SHA-512 digests offline (zero tokens)',
      input: { hint: '<text>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '');
        if (!raw) return { kind: 'error', text: 'Usage: /hash <text>' };
        const h = computeHashes(raw);
        return { kind: 'success', text: `Bytes: ${h.bytes}\nSHA-256: ${h.digests.sha256}\nSHA-512: ${h.digests.sha512}` };
      },
    }), 'crypto-codec-lab: /hash');

    cmdCtx.effect(() => commands.register({
      name: 'gen-secret',
      description: 'Generate a CSPRNG secret: /gen-secret [password|uuid|hex|base64url] [length]',
      input: { hint: '[password|uuid|hex|base64url] [length]' },
      handler: async (inv) => {
        const [kind = 'password', lenRaw] = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        const s = generateSecret({ kind, length: lenRaw ? Number(lenRaw) : undefined });
        return { kind: 'success', text: `${s.kind} (~${s.entropyBits} bits entropy):\n${s.value}` };
      },
    }), 'crypto-codec-lab: /gen-secret');

    cmdCtx.effect(() => commands.register({
      name: 'b64',
      description: 'Base64 encode/decode offline: /b64 <enc|dec> <text>',
      input: { hint: '<enc|dec> <text>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '').trim();
        const sp = raw.indexOf(' ');
        if (sp < 0) return { kind: 'error', text: 'Usage: /b64 <enc|dec> <text>' };
        const mode = raw.slice(0, sp).toLowerCase();
        const text = raw.slice(sp + 1);
        const op = mode === 'dec' ? 'b64_dec' : 'b64_enc';
        return { kind: 'success', text: transformCodec(text, op) };
      },
    }), 'crypto-codec-lab: /b64');
  });
}

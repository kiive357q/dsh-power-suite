import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { buildReplayCurl, maskHeaders, sanitizeChannel } from './webhook-core.mjs';

export const name = 'webhook-inspector';
export const inject = ['webServer'];

const MAX_EVENTS = 100;
const MAX_BODY_BYTES = 256 * 1024;

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

async function readRawBody(req, maxBytes = MAX_BODY_BYTES) {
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
  return Buffer.concat(chunks).toString('utf8');
}

export function verifyHmacSha256(payload, secret, providedSignature) {
  const cleanSig = String(providedSignature || '').trim().replace(/^sha256=/i, '');
  const expected = createHmac('sha256', String(secret || '')).update(String(payload || ''), 'utf8').digest('hex');
  if (!/^[0-9a-f]{64}$/i.test(cleanSig)) {
    return { valid: false, expected: `sha256=${expected}`, reason: 'Signature must be 64 hex chars (optional sha256= prefix)' };
  }
  const a = Buffer.from(cleanSig.toLowerCase(), 'hex');
  const b = Buffer.from(expected, 'hex');
  const valid = a.length === b.length && timingSafeEqual(a, b);
  return { valid, expected: `sha256=${expected}` };
}

export async function apply(ctx) {
  const events = [];

  const pushEvent = (ev) => {
    events.unshift(ev);
    if (events.length > MAX_EVENTS) events.length = MAX_EVENTS;
  };

  // Public local capture route: /webhook-inbox/<channel>
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/webhook-inbox',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const seg = url.pathname.slice('/webhook-inbox'.length).replace(/^\/+/, '');
        const channel = sanitizeChannel(seg.split('/')[0] || 'default');
        const rawBody = await readRawBody(req);
        let parsedJson = null;
        try {
          if (rawBody.trim()) parsedJson = JSON.parse(rawBody);
        } catch {}

        const query = {};
        for (const [k, v] of url.searchParams.entries()) query[k] = v;

        const record = {
          id: randomUUID().slice(0, 8),
          ts: new Date().toISOString(),
          channel,
          method: req.method || 'POST',
          path: url.pathname,
          query,
          headers: maskHeaders(req.headers),
          bytes: Buffer.byteLength(rawBody, 'utf8'),
          rawBody,
          parsedJson,
        };
        pushEvent(record);
        sendJson(res, 200, { ok: true, captured: true, id: record.id, channel });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'webhook-inspector: inbox route');

  // Inspector management & HMAC verification API
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/webhook-inspector-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/webhook-inspector-api'.length) || '/';

        if (req.method === 'GET' && sub === '/events') {
          const ch = url.searchParams.get('channel');
          const filtered = ch ? events.filter((e) => e.channel === sanitizeChannel(ch)) : events;
          const channels = [...new Set(['default', ...events.map((e) => e.channel)])];
          sendJson(res, 200, { ok: true, count: filtered.length, channels, events: filtered });
          return;
        }

        if (req.method === 'DELETE' && sub === '/events') {
          const ch = url.searchParams.get('channel');
          if (ch) {
            const target = sanitizeChannel(ch);
            for (let i = events.length - 1; i >= 0; i -= 1) {
              if (events[i].channel === target) events.splice(i, 1);
            }
          } else {
            events.length = 0;
          }
          sendJson(res, 200, { ok: true, remaining: events.length });
          return;
        }

        if (req.method === 'POST' && sub === '/verify-hmac') {
          const raw = await readRawBody(req);
          const body = raw ? JSON.parse(raw) : {};
          const check = verifyHmacSha256(body.payload ?? '', body.secret ?? '', body.signature ?? '');
          sendJson(res, 200, { ok: true, ...check });
          return;
        }

        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'webhook-inspector: management api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'webhook-url',
      description: 'Print local webhook capture path & sample curl command for a channel (zero tokens)',
      input: { hint: '[channel]' },
      handler: async (inv) => {
        const ch = sanitizeChannel(inv?.rawInput || 'default');
        const path = `/webhook-inbox/${ch}`;
        return {
          kind: 'success',
          text: [
            `Webhook Inbox Path: ${path}`,
            `Example test:`,
            `curl -X POST http://127.0.0.1:<dsh-port>${path} -H "Content-Type: application/json" -d '{"event":"ping"}'`,
          ].join('\n'),
        };
      },
    }), 'webhook-inspector: /webhook-url');

    cmdCtx.effect(() => commands.register({
      name: 'webhook-recent',
      description: 'List recent captured webhook requests (zero tokens)',
      input: { hint: '[channel]' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '').trim();
        const list = raw ? events.filter((e) => e.channel === sanitizeChannel(raw)) : events;
        if (!list.length) return { kind: 'success', text: 'No webhook events captured yet.' };
        const rows = list.slice(0, 12).map((e) => `• [${e.ts}] #${e.id} ${e.method} /webhook-inbox/${e.channel} (${e.bytes}B)`);
        const curl = buildReplayCurl(list[0]);
        return { kind: 'success', text: `Captured (${list.length}):\n${rows.join('\n')}\n\nLatest replay:\n${curl}` };
      },
    }), 'webhook-inspector: /webhook-recent');
  });
}

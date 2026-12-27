import { decodeJwtOffline, evaluateCron, runRegexTest } from './lab-core.mjs';

export const name = 'regex-cron-lab';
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
    path: '/dev-lab-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/dev-lab-api'.length) || '/';
        if (req.method === 'POST' && sub === '/cron') {
          const body = await readJsonBody(req);
          sendJson(res, 200, evaluateCron(body.expr, { count: body.count }));
          return;
        }
        if (req.method === 'POST' && sub === '/regex') {
          const body = await readJsonBody(req);
          sendJson(res, 200, runRegexTest(body.pattern, body.flags, body.sample, body.replacement));
          return;
        }
        if (req.method === 'POST' && sub === '/jwt') {
          const body = await readJsonBody(req);
          sendJson(res, 200, decodeJwtOffline(body.token));
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'regex-cron-lab: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'cron',
      description: 'Explain a 5-field cron expression & show next 5 run times (zero tokens)',
      input: { hint: '<min hour dom month dow>' },
      handler: async (inv) => {
        const expr = String(inv?.rawInput ?? '').trim();
        if (!expr) return { kind: 'error', text: 'Usage: /cron */15 9-18 * * 1-5' };
        const res = evaluateCron(expr, { count: 5 });
        if (!res.ok) return { kind: 'error', text: `Cron error: ${res.error}` };
        return {
          kind: 'success',
          text: `Cron \`${res.expression}\` — ${res.description}\nNext 5 runs (UTC):\n${res.nextRuns.map((t) => `• ${t}`).join('\n')}`,
        };
      },
    }), 'regex-cron-lab: /cron');

    cmdCtx.effect(() => commands.register({
      name: 'regex',
      description: 'Test a regex locally: /regex <pattern> :: <sample text> (zero tokens)',
      input: { hint: '<pattern> :: <sample>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '').trim();
        const m = /^([\s\S]+?)\s*::\s*([\s\S]+)$/.exec(raw);
        if (!m) return { kind: 'error', text: 'Usage: /regex (\\d+) :: Order 42 and 99' };
        const res = runRegexTest(m[1].trim(), 'g', m[2]);
        if (!res.ok) return { kind: 'error', text: `Regex error: ${res.error}` };
        if (!res.count) return { kind: 'success', text: '0 matches.' };
        const lines = res.matches.slice(0, 15).map((x, i) => `${i + 1}. @${x.index} "${x.match}"${x.groups.length ? ` groups=${JSON.stringify(x.groups)}` : ''}`);
        return { kind: 'success', text: `Found ${res.count} match(es):\n${lines.join('\n')}` };
      },
    }), 'regex-cron-lab: /regex');

    cmdCtx.effect(() => commands.register({
      name: 'jwt',
      description: 'Decode a JWT header & payload 100% offline (zero network, zero LLM tokens)',
      input: { hint: '<jwt-token>' },
      handler: async (inv) => {
        const token = String(inv?.rawInput ?? '').trim();
        if (!token) return { kind: 'error', text: 'Usage: /jwt <header.payload.signature>' };
        const res = decodeJwtOffline(token);
        if (!res.ok) return { kind: 'error', text: res.error };
        const status = res.expired === null ? 'no exp' : res.expired ? `EXPIRED (${res.expiresAt})` : `VALID until ${res.expiresAt}`;
        return {
          kind: 'success',
          text: `JWT (${status})\nHeader: ${JSON.stringify(res.header)}\nPayload: ${JSON.stringify(res.payload, null, 2)}`,
        };
      },
    }), 'regex-cron-lab: /jwt');
  });
}

import { encodeRedisResp, estimateRedisMemory } from './redis-core.mjs';

export const name = 'redis-resp-studio';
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
    path: '/redis-lab-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/redis-lab-api'.length) || '/';
        if (req.method === 'GET' && sub === '/resp') {
          sendJson(res, 200, { ok: true, ...encodeRedisResp(url.searchParams.get('cmd') || 'PING') });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'redis-resp-studio: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'redis-resp',
      description: 'Encode a Redis command into RESP wire protocol & check O(N)/TTL production safety (zero tokens)',
      input: { hint: '<redis-command>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '').trim();
        if (!raw) return { kind: 'error', text: 'Usage: /redis-resp SET session:42 "ok" EX 3600' };
        try {
          const r = encodeRedisResp(raw);
          const warnTxt = r.warnings.length ? `\nWarnings:\n${r.warnings.map((w) => `! ${w}`).join('\n')}` : '';
          return { kind: 'success', text: `RESP Wire Frame:\n${r.escaped}${warnTxt}` };
        } catch (err) {
          return { kind: 'error', text: err.message };
        }
      },
    }), 'redis-resp-studio: /redis-resp');

    cmdCtx.effect(() => commands.register({
      name: 'redis-mem',
      description: 'Estimate 64-bit Redis RAM footprint for N keys offline (zero tokens)',
      input: { hint: '<type=string|hash|zset|stream> <keyCount> [avgValBytes=128]' },
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        if (parts.length < 2) return { kind: 'error', text: 'Usage: /redis-mem string 1000000 256' };
        const m = estimateRedisMemory({ type: parts[0], keyCount: parts[1], avgValBytes: parts[2] || 128 });
        return {
          kind: 'success',
          text: `Redis RAM Estimate (${m.keyCount.toLocaleString()} ${m.type} keys): ~${m.totalMb} MiB (~${m.bytesPerEntry} B/key incl. 64-bit jemalloc + TTL overhead)`,
        };
      },
    }), 'redis-resp-studio: /redis-mem');
  });
}

import { computeSlaBudget, simulateBackoff } from './sre-core.mjs';

export const name = 'api-rate-backoff-sim';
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
    path: '/sre-calc-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/sre-calc-api'.length) || '/';
        if (req.method === 'GET' && sub === '/sla') {
          sendJson(res, 200, { ok: true, ...computeSlaBudget(url.searchParams.get('pct') || '99.9') });
          return;
        }
        if (req.method === 'GET' && sub === '/backoff') {
          sendJson(res, 200, {
            ok: true,
            ...simulateBackoff({
              baseMs: url.searchParams.get('base') || 200,
              maxMs: url.searchParams.get('max') || 10000,
              attempts: url.searchParams.get('attempts') || 6,
            }),
          });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'api-rate-backoff-sim: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'sla',
      description: 'Calculate daily, weekly, monthly & yearly SLA downtime error budget offline (zero tokens)',
      input: { hint: '<uptime-pct>' },
      handler: async (inv) => {
        try {
          const b = computeSlaBudget(inv?.rawInput || '99.9');
          return {
            kind: 'success',
            text: `SLA ${b.uptimePct}% Error Budget:\n  Daily: ${b.daily} | Weekly: ${b.weekly} | Monthly: ${b.monthly} | Yearly: ${b.yearly}\n  Max Failed / 1M Requests: ${b.failedPerMillionReq.toLocaleString()}`,
          };
        } catch (err) {
          return { kind: 'error', text: err.message };
        }
      },
    }), 'api-rate-backoff-sim: /sla');

    cmdCtx.effect(() => commands.register({
      name: 'backoff',
      description: 'Simulate exponential backoff + full/equal jitter retry delays offline (zero tokens)',
      input: { hint: '[baseMs=200] [maxMs=10000] [attempts=6]' },
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        const r = simulateBackoff({ baseMs: parts[0] || 200, maxMs: parts[1] || 10000, attempts: parts[2] || 6 });
        const lines = [
          `Exponential Backoff (${r.attempts} attempts, base=${r.baseMs}ms, cap=${r.maxMs}ms):`,
          `  Worst-Case Total Wait: ${r.maxCumulativeMs}ms | Expected Full-Jitter Total: ~${r.expectedFullJitterMs}ms`,
          ...r.steps.map((s) => `  #${s.attempt}: ceiling=${s.ceilingMs}ms | full-jitter=${s.fullJitterRange}`),
        ];
        return { kind: 'success', text: lines.join('\n') };
      },
    }), 'api-rate-backoff-sim: /backoff');
  });
}

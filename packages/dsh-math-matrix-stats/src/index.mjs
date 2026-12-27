import { analyzeMatrix, computeStats, evalMathExpr } from './math-core.mjs';

export const name = 'math-matrix-stats';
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
    path: '/math-stats-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/math-stats-api'.length) || '/';
        if (req.method === 'POST' && sub === '/eval') {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, result: evalMathExpr(body.expr ?? '') });
          return;
        }
        if (req.method === 'POST' && sub === '/stats') {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, stats: computeStats(body.data ?? '') });
          return;
        }
        if (req.method === 'POST' && sub === '/matrix') {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, matrix: analyzeMatrix(body.matrix ?? '') });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'math-matrix-stats: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'calc',
      description: 'Evaluate a safe scientific math expression offline (zero eval, zero tokens)',
      input: { hint: '<expression>' },
      handler: async (inv) => {
        const expr = String(inv?.rawInput ?? '').trim();
        if (!expr) return { kind: 'error', text: 'Usage: /calc (2^10 + sqrt(144)) / 4' };
        try {
          const val = evalMathExpr(expr);
          return { kind: 'success', text: `${expr} = ${val}` };
        } catch (err) {
          return { kind: 'error', text: `Math error: ${err.message}` };
        }
      },
    }), 'math-matrix-stats: /calc');

    cmdCtx.effect(() => commands.register({
      name: 'stats',
      description: 'Compute mean, median, stdDev, IQR, P95, P99 & min/max for numeric samples offline (zero tokens)',
      input: { hint: '<n1, n2, n3, ...>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '').trim();
        if (!raw) return { kind: 'error', text: 'Usage: /stats 12 18 22 25 40 95' };
        try {
          const s = computeStats(raw);
          return {
            kind: 'success',
            text: [
              `N=${s.count} | Sum=${s.sum} | Mean=${s.mean} | Median=${s.median}`,
              `Min=${s.min} | Max=${s.max} | Range=${s.range} | IQR=${s.iqr} (Q1=${s.q1}, Q3=${s.q3})`,
              `StdDev(pop)=${s.stdDevPop} | StdDev(sample)=${s.stdDevSample} | P90=${s.p90} | P95=${s.p95} | P99=${s.p99}`,
            ].join('\n'),
          };
        } catch (err) {
          return { kind: 'error', text: `Stats error: ${err.message}` };
        }
      },
    }), 'math-matrix-stats: /stats');
  });
}

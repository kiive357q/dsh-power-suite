import { calcWarehouseBudget, estimateDatasetStorage } from './storage-core.mjs';

export const name = 'parquet-arrow-sizer';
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
    path: '/storage-est-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/storage-est-api'.length) || '/';
        if (req.method === 'GET' && sub === '/estimate') {
          const rows = url.searchParams.get('rows') || '10M';
          const schema = url.searchParams.get('schema') || 'id:int64,ts:timestamp,user:string(36)';
          const codec = url.searchParams.get('codec') || 'zstd';
          sendJson(res, 200, { ok: true, ...estimateDatasetStorage({ rows, schema, codec }) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'parquet-arrow-sizer: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'storage-est',
      description: 'Estimate Apache Arrow RAM, Parquet (Zstd/Snappy), CSV/JSONL size & $5/TB scan savings offline (zero tokens)',
      input: { hint: '<rows> <col:type,...> [codec=zstd]' },
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        if (parts.length < 2) {
          return { kind: 'error', text: 'Usage: /storage-est 50M id:int64,ts:timestamp,user:string(36),vec:embedding(768) zstd' };
        }
        try {
          const r = estimateDatasetStorage({ rows: parts[0], schema: parts[1], codec: parts[2] || 'zstd' });
          return {
            kind: 'success',
            text: [
              `Rows: ${r.rows.toLocaleString('en-US')} | Columns: ${r.columnCount} | Parquet Codec: ${r.codec.toUpperCase()}`,
              `  Arrow RAM : ${r.totals.arrowFormatted}`,
              `  Parquet   : ${r.totals.parquetFormatted} (${r.totals.compressionRatioVsCsv}x smaller than CSV)`,
              `  CSV / JSONL: ${r.totals.csvFormatted} / ${r.totals.jsonlFormatted}`,
              `  $5/TB Cost (per 1k queries): Full JSONL $${r.warehouseScan.fullJsonlPer1kQueriesUsd} vs Column-Pruned Parquet $${r.warehouseScan.prunedParquetPer1kQueriesUsd} (-${r.warehouseScan.scanReductionPct}%)`,
            ].join('\n'),
          };
        } catch (err) {
          return { kind: 'error', text: String(err?.message ?? err) };
        }
      },
    }), 'parquet-arrow-sizer: /storage-est');

    cmdCtx.effect(() => commands.register({
      name: 'warehouse-cost',
      description: 'Calculate daily & monthly BigQuery/Athena query scan budget offline (zero tokens)',
      input: { hint: '<tbPerQuery> [queriesPerDay=100] [ratePerTbUsd=5]' },
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        if (!parts.length) return { kind: 'error', text: 'Usage: /warehouse-cost 0.25 200 5' };
        try {
          const r = calcWarehouseBudget({
            tbPerQuery: parts[0],
            queriesPerDay: parts[1] || 100,
            ratePerTbUsd: parts[2] || 5,
          });
          return {
            kind: 'success',
            text: `Scan: ${r.tbPerQuery} TB/query @ $${r.ratePerTbUsd}/TB (${r.queriesPerDay} q/day) => $${r.perQueryUsd}/query | $${r.dailyUsd}/day | $${r.monthlyUsd}/month`,
          };
        } catch (err) {
          return { kind: 'error', text: String(err?.message ?? err) };
        }
      },
    }), 'parquet-arrow-sizer: /warehouse-cost');
  });
}

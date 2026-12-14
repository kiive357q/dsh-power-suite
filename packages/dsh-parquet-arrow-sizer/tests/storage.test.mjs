import test from 'node:test';
import assert from 'node:assert/strict';
import { calcWarehouseBudget, estimateDatasetStorage, parseRowCount } from '../src/storage-core.mjs';

test('parseRowCount handles K/M/B suffixes cleanly', () => {
  assert.equal(parseRowCount('500k'), 500_000);
  assert.equal(parseRowCount('10M'), 10_000_000);
  assert.equal(parseRowCount('1.5B'), 1_500_000_000);
});

test('estimateDatasetStorage models Arrow, Parquet Zstd, CSV/JSONL and column-pruned scan savings', () => {
  const res = estimateDatasetStorage({
    rows: '10M',
    schema: 'id:int64,ts:timestamp,user:string(32),vec:embedding(768)',
    codec: 'zstd',
    queriedColumns: ['id', 'ts'],
  });
  assert.equal(res.rows, 10_000_000);
  assert.equal(res.columnCount, 4);
  assert.ok(res.totals.parquetDiskBytes < res.totals.arrowRamBytes);
  assert.ok(res.totals.parquetDiskBytes < res.totals.csvDiskBytes);
  assert.ok(res.warehouseScan.scanReductionPct > 95);
});

test('calcWarehouseBudget computes BigQuery/Athena daily and monthly USD', () => {
  const b = calcWarehouseBudget({ tbPerQuery: 0.5, queriesPerDay: 40, ratePerTbUsd: 5 });
  assert.equal(b.perQueryUsd, 2.5);
  assert.equal(b.dailyUsd, 100);
  assert.equal(b.monthlyUsd, 3000);
});

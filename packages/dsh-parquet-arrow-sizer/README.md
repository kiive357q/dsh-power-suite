# dsh-parquet-arrow-sizer

Offline Data Engineering storage & cloud warehouse scan-cost estimator for **DeepSeek Harness (`0.2.2-rc.5+`)**: models **Apache Arrow** in-memory buffers, **Apache Parquet** (`zstd` / `snappy` / `gzip`), **CSV**, and **JSONL** footprints plus **$5/TB** column-pruned query costs.

## Slash Commands
- `/storage-est <rows> <col:type,...> [codec=zstd]` — Estimate Arrow RAM, Parquet, CSV & JSONL sizes (e.g. `/storage-est 50M id:int64,ts:timestamp,user:string(36),vec:embedding(768)`).
- `/warehouse-cost <tbScanned> [queriesPerDay=100] [ratePerTbUsd=5]` — Estimate daily/monthly BigQuery or Athena on-demand scan cost.

## Local HTTP API
- `GET /storage-est-api/estimate?rows=10M&schema=id:int64,name:string(32)&codec=zstd`

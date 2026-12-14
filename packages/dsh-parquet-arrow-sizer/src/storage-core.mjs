const CODEC_FACTORS = {
  zstd: 0.78,
  snappy: 1.0,
  gzip: 0.82,
  uncompressed: 1.85,
};

export function parseRowCount(raw) {
  const s = String(raw ?? '').trim().replace(/,/g, '');
  const m = s.match(/^(\d+(?:\.\d+)?)\s*([kmbKMB])?$/);
  if (!m) throw new Error(`Invalid row count: "${raw}" (examples: 500k, 10M, 1.5B)`);
  const base = Number(m[1]);
  const unit = (m[2] || '').toUpperCase();
  const mult = unit === 'K' ? 1e3 : unit === 'M' ? 1e6 : unit === 'B' ? 1e9 : 1;
  const rows = Math.round(base * mult);
  if (!Number.isFinite(rows) || rows <= 0) throw new Error('Row count must be positive');
  return rows;
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const units = ['KB', 'MB', 'GB', 'TB', 'PB'];
  let val = bytes / 1024;
  let idx = 0;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val.toFixed(val >= 100 ? 1 : 2)} ${units[idx]}`;
}

export function parseSchemaSpec(spec) {
  const tokens = String(spec ?? '')
    .split(/[,\n;]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  if (!tokens.length) throw new Error('Schema cannot be empty (e.g. id:int64,name:string(32))');

  return tokens.map((tok, idx) => {
    const colon = tok.indexOf(':');
    const name = colon > 0 ? tok.slice(0, colon).trim() : `col_${idx + 1}`;
    const rawType = (colon > 0 ? tok.slice(colon + 1) : tok).trim().toLowerCase();
    const m = rawType.match(/^([a-z0-9_]+)(?:\((\d+)\))?$/);
    if (!m) throw new Error(`Invalid column type "${rawType}" in "${tok}"`);
    const base = m[1];
    const param = m[2] ? Number(m[2]) : null;

    if (base === 'int8' || base === 'uint8') {
      return { name, type: base, arrowBytes: 1.125, csvBytes: 3, parquetBaseBytes: 0.45 };
    }
    if (base === 'int16' || base === 'uint16') {
      return { name, type: base, arrowBytes: 2.125, csvBytes: 5, parquetBaseBytes: 0.85 };
    }
    if (base === 'int32' || base === 'uint32' || base === 'date') {
      return { name, type: base, arrowBytes: 4.125, csvBytes: 9, parquetBaseBytes: 1.6 };
    }
    if (base === 'int64' || base === 'uint64' || base === 'bigint') {
      return { name, type: 'int64', arrowBytes: 8.125, csvBytes: 13, parquetBaseBytes: 2.9 };
    }
    if (base === 'timestamp' || base === 'datetime') {
      return { name, type: 'timestamp', arrowBytes: 8.125, csvBytes: 24, parquetBaseBytes: 2.4 };
    }
    if (base === 'float32' || base === 'float') {
      return { name, type: 'float32', arrowBytes: 4.125, csvBytes: 10, parquetBaseBytes: 3.1 };
    }
    if (base === 'float64' || base === 'double') {
      return { name, type: 'float64', arrowBytes: 8.125, csvBytes: 14, parquetBaseBytes: 5.8 };
    }
    if (base === 'bool' || base === 'boolean') {
      return { name, type: 'bool', arrowBytes: 0.25, csvBytes: 5, parquetBaseBytes: 0.14 };
    }
    if (base === 'uuid') {
      return { name, type: 'uuid', arrowBytes: 16.125, csvBytes: 36, parquetBaseBytes: 14.5 };
    }
    if (base === 'string' || base === 'varchar' || base === 'utf8') {
      const len = Math.max(1, param ?? 32);
      return { name, type: `string(${len})`, arrowBytes: len + 4.125, csvBytes: len + 2, parquetBaseBytes: Math.max(1.2, len * 0.36) };
    }
    if (base === 'json') {
      const len = Math.max(8, param ?? 192);
      return { name, type: `json(${len})`, arrowBytes: len + 4.125, csvBytes: len + 4, parquetBaseBytes: len * 0.32 };
    }
    if (base === 'embedding' || base === 'vector') {
      const dim = Math.max(2, param ?? 768);
      return { name, type: `embedding(${dim})`, arrowBytes: dim * 4 + 4.125, csvBytes: dim * 9, parquetBaseBytes: dim * 3.55 };
    }
    throw new Error(`Unsupported column type "${base}" (use int64, float64, timestamp, bool, uuid, string(N), json(N), embedding(D))`);
  });
}

export function estimateDatasetStorage({ rows, schema, codec = 'zstd', queriedColumns = [] }) {
  const rowCount = typeof rows === 'number' ? rows : parseRowCount(rows);
  const cols = Array.isArray(schema) ? schema : parseSchemaSpec(schema);
  const normCodec = String(codec || 'zstd').toLowerCase();
  const codecFactor = CODEC_FACTORS[normCodec];
  if (!codecFactor) throw new Error(`Unsupported Parquet codec "${codec}" (use zstd, snappy, gzip, uncompressed)`);

  const columnBreakdown = cols.map((c) => {
    const arrowTotal = Math.round(rowCount * c.arrowBytes);
    const csvTotal = Math.round(rowCount * (c.csvBytes + 1));
    const jsonlTotal = Math.round(rowCount * (c.csvBytes + c.name.length + 5));
    const parquetPerRow = Math.min(c.arrowBytes, c.parquetBaseBytes * codecFactor);
    const parquetTotal = Math.round(rowCount * parquetPerRow) + 4096;
    return {
      name: c.name,
      type: c.type,
      arrowBytes: arrowTotal,
      csvBytes: csvTotal,
      jsonlBytes: jsonlTotal,
      parquetBytes: parquetTotal,
    };
  });

  const sumBy = (key) => columnBreakdown.reduce((acc, c) => acc + c[key], 0);
  const arrowRamBytes = sumBy('arrowBytes');
  const csvDiskBytes = sumBy('csvBytes');
  const jsonlDiskBytes = sumBy('jsonlBytes') + rowCount * 2;
  const parquetDiskBytes = sumBy('parquetBytes');

  const activeNames = queriedColumns.length
    ? new Set(queriedColumns.map((x) => x.trim()).filter(Boolean))
    : new Set(cols.filter((c) => !c.type.startsWith('embedding')).slice(0, Math.min(2, cols.length)).map((c) => c.name));

  const prunedParquetBytes = columnBreakdown
    .filter((c) => activeNames.has(c.name))
    .reduce((acc, c) => acc + c.parquetBytes, 0) || parquetDiskBytes;

  const TB = 1024 ** 4;
  const RATE_USD_PER_TB = 5.0;
  const fullJsonlQueryUsd = (jsonlDiskBytes / TB) * RATE_USD_PER_TB;
  const prunedParquetQueryUsd = (prunedParquetBytes / TB) * RATE_USD_PER_TB;
  const savingsPct = jsonlDiskBytes > 0
    ? Number((((jsonlDiskBytes - prunedParquetBytes) / jsonlDiskBytes) * 100).toFixed(2))
    : 0;

  return {
    rows: rowCount,
    codec: normCodec,
    columnCount: cols.length,
    totals: {
      arrowRamBytes,
      parquetDiskBytes,
      csvDiskBytes,
      jsonlDiskBytes,
      arrowFormatted: formatBytes(arrowRamBytes),
      parquetFormatted: formatBytes(parquetDiskBytes),
      csvFormatted: formatBytes(csvDiskBytes),
      jsonlFormatted: formatBytes(jsonlDiskBytes),
      compressionRatioVsCsv: Number((csvDiskBytes / Math.max(1, parquetDiskBytes)).toFixed(2)),
    },
    warehouseScan: {
      queriedColumns: [...activeNames],
      prunedParquetBytes,
      prunedFormatted: formatBytes(prunedParquetBytes),
      fullJsonlPer1kQueriesUsd: Number((fullJsonlQueryUsd * 1000).toFixed(2)),
      prunedParquetPer1kQueriesUsd: Number((prunedParquetQueryUsd * 1000).toFixed(2)),
      scanReductionPct: savingsPct,
    },
    columns: columnBreakdown,
  };
}

export function calcWarehouseBudget({ tbPerQuery, queriesPerDay = 100, ratePerTbUsd = 5 }) {
  const tb = Number(tbPerQuery);
  const qpd = Number(queriesPerDay);
  const rate = Number(ratePerTbUsd);
  if (!Number.isFinite(tb) || tb <= 0) throw new Error('tbPerQuery must be > 0');
  if (!Number.isFinite(qpd) || qpd <= 0) throw new Error('queriesPerDay must be > 0');
  if (!Number.isFinite(rate) || rate <= 0) throw new Error('ratePerTbUsd must be > 0');
  const perQueryUsd = tb * rate;
  const dailyUsd = perQueryUsd * qpd;
  const monthlyUsd = dailyUsd * 30;
  return {
    tbPerQuery: tb,
    queriesPerDay: qpd,
    ratePerTbUsd: rate,
    perQueryUsd: Number(perQueryUsd.toFixed(4)),
    dailyUsd: Number(dailyUsd.toFixed(2)),
    monthlyUsd: Number(monthlyUsd.toFixed(2)),
  };
}

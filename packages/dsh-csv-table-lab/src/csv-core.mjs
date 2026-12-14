/**
 * Pure RFC 4180 CSV/TSV parser, numeric column profiler, Markdown & JSON converter.
 */

export function parseCsv(text, delimiter) {
  const raw = String(text ?? '').replace(/^\ufeff/, '');
  if (!raw.trim()) return { headers: [], rows: [], delimiter: ',' };

  const firstLine = raw.split(/\r?\n/, 1)[0] || '';
  const delim = delimiter || (firstLine.includes('\t') && !firstLine.includes(',') ? '\t' : ',');

  const matrix = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (inQuotes) {
      if (ch === '"') {
        if (raw[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delim) {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (raw[i + 1] === '\n') i += 1;
      row.push(field);
      matrix.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      matrix.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    matrix.push(row);
  }

  const nonEmpty = matrix.filter((r) => r.some((cell) => cell.trim() !== ''));
  if (!nonEmpty.length) return { headers: [], rows: [], delimiter: delim };
  const headers = nonEmpty[0].map((h, i) => h.trim() || `col_${i + 1}`);
  const rows = nonEmpty.slice(1).map((r) => headers.map((_, i) => r[i] ?? ''));
  return { headers, rows, delimiter: delim };
}

export function profileColumns(parsed) {
  const { headers, rows } = parsed;
  return headers.map((name, colIdx) => {
    const vals = rows.map((r) => String(r[colIdx] ?? '').trim());
    const nonEmpty = vals.filter(Boolean);
    const nums = nonEmpty.map(Number).filter((n) => Number.isFinite(n));
    const isNumeric = nonEmpty.length > 0 && nums.length === nonEmpty.length;
    if (isNumeric) {
      const sum = nums.reduce((a, b) => a + b, 0);
      return {
        name,
        type: 'number',
        count: nonEmpty.length,
        nulls: vals.length - nonEmpty.length,
        min: Math.min(...nums),
        max: Math.max(...nums),
        sum: Number(sum.toFixed(4)),
        mean: Number((sum / nums.length).toFixed(4)),
      };
    }
    return {
      name,
      type: 'string',
      count: nonEmpty.length,
      nulls: vals.length - nonEmpty.length,
      unique: new Set(nonEmpty).size,
    };
  });
}

export function csvToMarkdown(parsed, limit = 50) {
  if (!parsed.headers.length) return '_Empty table_';
  const esc = (v) => String(v ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
  const head = `| ${parsed.headers.map(esc).join(' | ')} |`;
  const sep = `| ${parsed.headers.map(() => '---').join(' | ')} |`;
  const body = parsed.rows.slice(0, limit).map((r) => `| ${r.map(esc).join(' | ')} |`);
  return [head, sep, ...body].join('\n');
}

export function csvToJsonObjects(parsed) {
  return parsed.rows.map((r) => {
    const obj = {};
    parsed.headers.forEach((h, i) => {
      const raw = r[i] ?? '';
      obj[h] = raw !== '' && !Number.isNaN(Number(raw)) && /^-?\d+(\.\d+)?$/.test(raw.trim()) ? Number(raw) : raw;
    });
    return obj;
  });
}

// CJK-aware GFM Markdown table parser, formatter, sorter & LaTeX booktabs / JSON / CSV exporter

function displayWidth(str) {
  let w = 0;
  for (const ch of String(str ?? '')) {
    const cp = ch.codePointAt(0);
    const wide =
      (cp >= 0x1100 && cp <= 0x115f) ||
      (cp >= 0x2e80 && cp <= 0xa4cf) ||
      (cp >= 0xac00 && cp <= 0xd7a3) ||
      (cp >= 0xf900 && cp <= 0xfaff) ||
      (cp >= 0xff00 && cp <= 0xff60);
    w += wide ? 2 : 1;
  }
  return w;
}

function padCell(str, width, align) {
  const diff = Math.max(0, width - displayWidth(str));
  if (align === 'right') return ' '.repeat(diff) + str;
  if (align === 'center') {
    const l = Math.floor(diff / 2);
    return ' '.repeat(l) + str + ' '.repeat(diff - l);
  }
  return str + ' '.repeat(diff);
}

function splitPipeRow(line) {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|')) s = s.slice(0, -1);
  return s.split('|').map((c) => c.trim());
}

function isSeparatorRow(cells) {
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

export function parseMarkdownTable(rawText) {
  const lines = String(rawText ?? '').split(/\r?\n/).map((l) => l.trim()).filter((l) => l.includes('|'));
  if (!lines.length) throw new Error('No pipe-delimited Markdown table rows found');
  const parsed = lines.map(splitPipeRow);
  const headers = parsed[0];
  let aligns = headers.map(() => 'left');
  let startIdx = 1;

  if (parsed.length > 1 && isSeparatorRow(parsed[1])) {
    aligns = parsed[1].map((cell) => {
      const l = cell.startsWith(':');
      const r = cell.endsWith(':');
      if (l && r) return 'center';
      if (r) return 'right';
      return 'left';
    });
    startIdx = 2;
  }

  const colCount = Math.max(headers.length, ...parsed.slice(startIdx).map((r) => r.length));
  while (headers.length < colCount) headers.push(`Col${headers.length + 1}`);
  while (aligns.length < colCount) aligns.push('left');

  const rows = parsed.slice(startIdx).map((r) => {
    const out = r.slice(0, colCount);
    while (out.length < colCount) out.push('');
    return out;
  });

  return { headers, aligns, rows };
}

export function formatMarkdownTable(tbl) {
  const widths = tbl.headers.map((h, i) =>
    Math.max(3, displayWidth(h), ...tbl.rows.map((r) => displayWidth(r[i] ?? ''))),
  );
  const fmtRow = (cells) =>
    `| ${cells.map((c, i) => padCell(c ?? '', widths[i], tbl.aligns[i])).join(' | ')} |`;
  const sep = `| ${widths.map((w, i) => {
    const a = tbl.aligns[i];
    if (a === 'center') return `:${'-'.repeat(Math.max(1, w - 2))}:`;
    if (a === 'right') return `${'-'.repeat(Math.max(2, w - 1))}:`;
    return '-'.repeat(w);
  }).join(' | ')} |`;

  return [fmtRow(tbl.headers), sep, ...tbl.rows.map(fmtRow)].join('\n');
}

function escapeLatex(s) {
  return String(s ?? '').replace(/([%&#_{}$])/g, '\\$1');
}

export function tableToLatexBooktabs(tbl) {
  const colSpec = tbl.aligns.map((a) => (a === 'right' ? 'r' : a === 'center' ? 'c' : 'l')).join('');
  const lines = [
    `\\begin{tabular}{${colSpec}}`,
    '  \\toprule',
    `  ${tbl.headers.map((h) => `\\textbf{${escapeLatex(h)}}`).join(' & ')} \\\\`,
    '  \\midrule',
    ...tbl.rows.map((r) => `  ${r.map(escapeLatex).join(' & ')} \\\\`),
    '  \\bottomrule',
    '\\end{tabular}',
  ];
  return lines.join('\n');
}

export function tableToJson(tbl) {
  return JSON.stringify(
    tbl.rows.map((r) => {
      const obj = {};
      tbl.headers.forEach((h, i) => { obj[h] = r[i] ?? ''; });
      return obj;
    }),
    null,
    2,
  );
}

export function sortTableRows(tbl, colIndex, asc = true) {
  const rows = [...tbl.rows].sort((a, b) => {
    const av = a[colIndex] ?? '';
    const bv = b[colIndex] ?? '';
    const an = Number(av);
    const bn = Number(bv);
    const cmp = Number.isFinite(an) && Number.isFinite(bn) && av !== '' && bv !== ''
      ? an - bn
      : av.localeCompare(bv);
    return asc ? cmp : -cmp;
  });
  return { ...tbl, rows };
}

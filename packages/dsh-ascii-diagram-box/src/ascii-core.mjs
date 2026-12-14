// CJK-aware Unicode/ASCII box, flow pipeline, directory tree & table renderer

export const BOX_STYLES = {
  rounded: { tl: '╭', tr: '╮', bl: '╰', br: '╯', h: '─', v: '│', ml: '├', mr: '┤', tm: '┬', bm: '┴', x: '┼' },
  single: { tl: '┌', tr: '┐', bl: '└', br: '┘', h: '─', v: '│', ml: '├', mr: '┤', tm: '┬', bm: '┴', x: '┼' },
  double: { tl: '╔', tr: '╗', bl: '╚', br: '╝', h: '═', v: '║', ml: '╠', mr: '╣', tm: '╦', bm: '╩', x: '╬' },
  heavy: { tl: '┏', tr: '┓', bl: '┗', br: '┛', h: '━', v: '┃', ml: '┣', mr: '┫', tm: '┳', bm: '┻', x: '╋' },
  ascii: { tl: '+', tr: '+', bl: '+', br: '+', h: '-', v: '|', ml: '+', mr: '+', tm: '+', bm: '+', x: '+' },
};

export function displayWidth(str) {
  let w = 0;
  for (const ch of String(str ?? '')) {
    const cp = ch.codePointAt(0);
    const wide =
      (cp >= 0x1100 && cp <= 0x115f) ||
      (cp >= 0x2e80 && cp <= 0xa4cf) ||
      (cp >= 0xac00 && cp <= 0xd7a3) ||
      (cp >= 0xf900 && cp <= 0xfaff) ||
      (cp >= 0xfe10 && cp <= 0xfe6f) ||
      (cp >= 0xff00 && cp <= 0xff60) ||
      (cp >= 0x1f300 && cp <= 0x1faff);
    w += wide ? 2 : 1;
  }
  return w;
}

function padRight(str, width) {
  const diff = Math.max(0, width - displayWidth(str));
  return str + ' '.repeat(diff);
}

export function renderBox(text, { style = 'rounded', title = '', padding = 1 } = {}) {
  const s = BOX_STYLES[style] || BOX_STYLES.rounded;
  const lines = String(text ?? '').split(/\r?\n/);
  const titleStr = title ? ` ${title} ` : '';
  const contentW = Math.max(displayWidth(titleStr), ...lines.map(displayWidth), 4);
  const innerW = contentW + padding * 2;
  const padStr = ' '.repeat(padding);

  let top;
  if (titleStr) {
    const rem = Math.max(0, innerW - displayWidth(titleStr) - 1);
    top = `${s.tl}${s.h}${titleStr}${s.h.repeat(rem)}${s.tr}`;
  } else {
    top = `${s.tl}${s.h.repeat(innerW)}${s.tr}`;
  }
  const body = lines.map((ln) => `${s.v}${padStr}${padRight(ln, contentW)}${padStr}${s.v}`);
  const bottom = `${s.bl}${s.h.repeat(innerW)}${s.br}`;
  return [top, ...body, bottom].join('\n');
}

export function renderFlow(steps, { style = 'rounded', direction = 'horizontal' } = {}) {
  const list = (Array.isArray(steps) ? steps : String(steps ?? '').split(/->|=>|→|,|\r?\n/))
    .map((x) => x.trim())
    .filter(Boolean);
  if (!list.length) return '';
  const s = BOX_STYLES[style] || BOX_STYLES.rounded;

  if (direction === 'vertical') {
    const maxW = Math.max(...list.map(displayWidth), 4);
    const out = [];
    for (let i = 0; i < list.length; i++) {
      const box = renderBox(padRight(list[i], maxW), { style, padding: 1 });
      out.push(box);
      if (i < list.length - 1) {
        const mid = Math.floor((maxW + 4) / 2);
        out.push(`${' '.repeat(mid)}│`);
        out.push(`${' '.repeat(mid)}▼`);
      }
    }
    return out.join('\n');
  }

  const arrow = style === 'ascii' ? ' --> ' : ' ──▶ ';
  const gap = ' '.repeat(displayWidth(arrow));
  const top = [];
  const mid = [];
  const bot = [];
  for (let i = 0; i < list.length; i++) {
    const label = list[i];
    const w = displayWidth(label) + 2;
    top.push(`${s.tl}${s.h.repeat(w)}${s.tr}`);
    mid.push(`${s.v} ${label} ${s.v}`);
    bot.push(`${s.bl}${s.h.repeat(w)}${s.br}`);
    if (i < list.length - 1) {
      top.push(gap);
      mid.push(arrow);
      bot.push(gap);
    }
  }
  return [top.join(''), mid.join(''), bot.join('')].join('\n');
}

export function renderPathTree(rawText) {
  const lines = String(rawText ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return '';
  const root = new Map();
  for (const ln of lines) {
    const parts = ln.replace(/\\/g, '/').split('/').filter(Boolean);
    let cur = root;
    for (const seg of parts) {
      if (!cur.has(seg)) cur.set(seg, new Map());
      cur = cur.get(seg);
    }
  }

  const out = [];
  function walk(map, prefix) {
    const entries = [...map.entries()];
    entries.forEach(([key, child], idx) => {
      const last = idx === entries.length - 1;
      out.push(`${prefix}${last ? '└── ' : '├── '}${key}${child.size ? '/' : ''}`);
      if (child.size) walk(child, prefix + (last ? '    ' : '│   '));
    });
  }
  walk(root, '');
  return out.join('\n');
}

export function renderBoxTable(rawText, { style = 'single' } = {}) {
  const s = BOX_STYLES[style] || BOX_STYLES.single;
  const rows = String(rawText ?? '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => l.split('|').map((c) => c.trim()));
  if (!rows.length) return '';

  const colCount = Math.max(...rows.map((r) => r.length));
  const widths = Array.from({ length: colCount }, () => 1);
  for (const r of rows) {
    for (let c = 0; c < colCount; c++) {
      widths[c] = Math.max(widths[c], displayWidth(r[c] ?? ''));
    }
  }

  const line = (l, m, r) => l + widths.map((w) => s.h.repeat(w + 2)).join(m) + r;
  const formatRow = (r) =>
    s.v + widths.map((w, i) => ` ${padRight(r[i] ?? '', w)} `).join(s.v) + s.v;

  const out = [line(s.tl, s.tm, s.tr), formatRow(rows[0])];
  if (rows.length > 1) {
    out.push(line(s.ml, s.x, s.mr));
    for (let i = 1; i < rows.length; i++) out.push(formatRow(rows[i]));
  }
  out.push(line(s.bl, s.bm, s.br));
  return out.join('\n');
}

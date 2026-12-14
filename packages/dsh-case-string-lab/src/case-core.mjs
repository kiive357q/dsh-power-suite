// Offline identifier case converter & multiline string transformer

export function splitWords(input) {
  const s = String(input ?? '').trim();
  if (!s) return [];
  const spaced = s
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/[^A-Za-z0-9]+/g, ' ')
    .trim();
  return spaced ? spaced.split(/\s+/).map((w) => w.toLowerCase()) : [];
}

const cap = (w) => (w ? w[0].toUpperCase() + w.slice(1) : '');

export function convertAllCases(input) {
  const words = splitWords(input);
  return {
    words,
    camelCase: words.map((w, i) => (i === 0 ? w : cap(w))).join(''),
    PascalCase: words.map(cap).join(''),
    snake_case: words.join('_'),
    SCREAMING_SNAKE_CASE: words.join('_').toUpperCase(),
    'kebab-case': words.join('-'),
    'dot.case': words.join('.'),
    'Title Case': words.map(cap).join(' '),
    'path/case': words.join('/'),
  };
}

export function transformLines(rawText, { trim = true, removeEmpty = true, dedupe = true, sort = 'none', prefix = '', suffix = '' } = {}) {
  let lines = String(rawText ?? '').split(/\r?\n/);
  const originalCount = lines.length;
  if (trim) lines = lines.map((l) => l.trim());
  if (removeEmpty) lines = lines.filter(Boolean);
  if (dedupe) {
    const seen = new Set();
    lines = lines.filter((l) => {
      if (seen.has(l)) return false;
      seen.add(l);
      return true;
    });
  }
  if (sort === 'asc') lines = [...lines].sort((a, b) => a.localeCompare(b));
  else if (sort === 'desc') lines = [...lines].sort((a, b) => b.localeCompare(a));
  else if (sort === 'len') lines = [...lines].sort((a, b) => a.length - b.length || a.localeCompare(b));

  const out = lines.map((l) => `${prefix}${l}${suffix}`);
  return { originalCount, finalCount: out.length, removed: originalCount - out.length, output: out.join('\n') };
}

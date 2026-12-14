// Pure browser + Node Unicode security inspector & i18n JSON comparator

const BIDI_CONTROLS = new Set([
  0x061c, 0x200e, 0x200f,
  0x202a, 0x202b, 0x202c, 0x202d, 0x202e,
  0x2066, 0x2067, 0x2068, 0x2069,
]);

const ZERO_WIDTH = new Set([
  0x00ad, 0x034f, 0x180e,
  0x200b, 0x200c, 0x200d,
  0x2060, 0x2061, 0x2062, 0x2063, 0x2064,
  0xfeff,
]);

const CYRILLIC_LOOKALIKES = new Map([
  [0x0430, 'a'], [0x0435, 'e'], [0x043e, 'o'], [0x0440, 'p'],
  [0x0441, 'c'], [0x0443, 'y'], [0x0445, 'x'], [0x0456, 'i'],
  [0x0410, 'A'], [0x0412, 'B'], [0x0415, 'E'], [0x041a, 'K'],
  [0x041c, 'M'], [0x041d, 'H'], [0x041e, 'O'], [0x0420, 'P'],
  [0x0421, 'C'], [0x0422, 'T'], [0x0425, 'X'],
]);

function utf8Len(cp) {
  if (cp <= 0x7f) return 1;
  if (cp <= 0x7ff) return 2;
  if (cp <= 0xffff) return 3;
  return 4;
}

function classifyCodePoint(cp) {
  if (BIDI_CONTROLS.has(cp)) return { category: 'BiDi-Control', warning: 'Trojan Source / BiDi override control' };
  if (ZERO_WIDTH.has(cp)) return { category: 'Zero-Width', warning: 'Invisible / zero-width character' };
  if (cp >= 0xe0000 && cp <= 0xe007f) return { category: 'Unicode-Tag', warning: 'Hidden Unicode Tag smuggling char' };
  if (cp < 0x20 && cp !== 0x09 && cp !== 0x0a && cp !== 0x0d) return { category: 'C0-Control', warning: 'Non-printable control char' };
  if (cp >= 0x20 && cp <= 0x7e) return { category: 'ASCII', warning: null };
  if (cp >= 0x4e00 && cp <= 0x9fff) return { category: 'CJK', warning: null };
  if (cp >= 0x1f000) return { category: 'Emoji/SMP', warning: null };
  return { category: 'Unicode', warning: null };
}

export function inspectUnicode(rawText) {
  const text = String(rawText ?? '');
  const chars = [...text];
  const hasLatin = /[A-Za-z]/.test(text);
  let utf8ByteLength = 0;
  let bidiCount = 0;
  let zeroWidthCount = 0;
  let tagCount = 0;
  let homoglyphCount = 0;
  const codepoints = [];

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const cp = ch.codePointAt(0);
    const bytes = utf8Len(cp);
    utf8ByteLength += bytes;
    let { category, warning } = classifyCodePoint(cp);
    if (BIDI_CONTROLS.has(cp)) bidiCount++;
    else if (ZERO_WIDTH.has(cp)) zeroWidthCount++;
    else if (cp >= 0xe0000 && cp <= 0xe007f) tagCount++;
    else if (hasLatin && CYRILLIC_LOOKALIKES.has(cp)) {
      homoglyphCount++;
      category = 'Homoglyph';
      warning = `Cyrillic lookalike for ASCII '${CYRILLIC_LOOKALIKES.get(cp)}'`;
    }

    const hex = `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`;
    codepoints.push({
      index: i,
      char: warning ? '' : ch,
      hex,
      codePoint: cp,
      utf8Bytes: bytes,
      utf16Units: ch.length,
      category,
      warning,
    });
  }

  const suspiciousCount = bidiCount + zeroWidthCount + tagCount + homoglyphCount;
  return {
    codepointCount: chars.length,
    utf16Length: text.length,
    utf8ByteLength,
    suspiciousCount,
    bidiCount,
    zeroWidthCount,
    tagCount,
    homoglyphCount,
    hasAnomalies: suspiciousCount > 0,
    codepoints,
  };
}

export function stripSuspiciousUnicode(rawText) {
  const out = [];
  let removed = 0;
  for (const ch of String(rawText ?? '')) {
    const cp = ch.codePointAt(0);
    if (BIDI_CONTROLS.has(cp) || ZERO_WIDTH.has(cp) || (cp >= 0xe0000 && cp <= 0xe007f)) {
      removed++;
      continue;
    }
    out.push(ch);
  }
  return { clean: out.join(''), removed };
}

export function flattenI18n(obj, prefix = '', acc = {}) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return acc;
  for (const key of Object.keys(obj).sort()) {
    const full = prefix ? `${prefix}.${key}` : key;
    const val = obj[key];
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      flattenI18n(val, full, acc);
    } else {
      acc[full] = val;
    }
  }
  return acc;
}

export function extractPlaceholders(value) {
  if (typeof value !== 'string') return [];
  const found = new Set();
  const patterns = [
    /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g,
    /\$\{([a-zA-Z0-9_.-]+)\}/g,
    /(?<!\{)\{([a-zA-Z0-9_.-]+)\}(?!\})/g,
    /(%(?:\d+\$)?[sdif])/g,
  ];
  for (const re of patterns) {
    let m;
    while ((m = re.exec(value)) !== null) {
      found.add(m[1]);
    }
  }
  return [...found].sort();
}

export function diffI18n(baseObj, targetObj) {
  const baseMap = flattenI18n(baseObj);
  const targetMap = flattenI18n(targetObj);
  const baseKeys = Object.keys(baseMap);
  const targetKeys = Object.keys(targetMap);

  const missing = [];
  const extra = [];
  const empty = [];
  const placeholderMismatches = [];

  for (const key of baseKeys) {
    if (!Object.prototype.hasOwnProperty.call(targetMap, key)) {
      missing.push(key);
      continue;
    }
    const bv = baseMap[key];
    const tv = targetMap[key];
    if (typeof bv === 'string' && bv.trim() !== '' && (tv === null || tv === undefined || (typeof tv === 'string' && tv.trim() === ''))) {
      empty.push(key);
      continue;
    }
    if (typeof bv === 'string' && typeof tv === 'string') {
      const bp = extractPlaceholders(bv);
      const tp = extractPlaceholders(tv);
      if (bp.join(',') !== tp.join(',')) {
        placeholderMismatches.push({ key, base: bp, target: tp });
      }
    }
  }

  for (const key of targetKeys) {
    if (!Object.prototype.hasOwnProperty.call(baseMap, key)) {
      extra.push(key);
    }
  }

  const translated = Math.max(0, baseKeys.length - missing.length - empty.length);
  const coveragePct = baseKeys.length === 0 ? 100 : Math.round((translated / baseKeys.length) * 1000) / 10;

  const missingStub = {};
  for (const k of missing) missingStub[k] = baseMap[k];

  return {
    baseCount: baseKeys.length,
    targetCount: targetKeys.length,
    coveragePct,
    missing,
    extra,
    empty,
    placeholderMismatches,
    missingStub,
  };
}

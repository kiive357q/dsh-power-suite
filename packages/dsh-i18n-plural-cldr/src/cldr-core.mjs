export const DEFAULT_LOCALES = [
  'zh-CN',
  'en-US',
  'ja-JP',
  'de-DE',
  'fr-FR',
  'es-ES',
  'ru-RU',
  'ar-SA',
];

export function formatLocaleMatrix({ number = 1234567.89, currency = 'CNY', locales = DEFAULT_LOCALES } = {}) {
  const num = Number(number);
  if (!Number.isFinite(num)) throw new Error(`Invalid number "${number}"`);
  const cur = String(currency || 'CNY').trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(cur)) throw new Error(`Currency must be a 3-letter ISO-4217 code (got "${currency}")`);

  const rows = locales.map((loc) => {
    const currencyFmt = new Intl.NumberFormat(loc, { style: 'currency', currency: cur }).format(num);
    const compactFmt = new Intl.NumberFormat(loc, { notation: 'compact', maximumFractionDigits: 2 }).format(num);
    const cardinalRule = new Intl.PluralRules(loc, { type: 'cardinal' });
    const ordinalRule = new Intl.PluralRules(loc, { type: 'ordinal' });
    const relDays = new Intl.RelativeTimeFormat(loc, { numeric: 'auto' }).format(-Math.max(1, Math.min(30, Math.round(Math.abs(num)) || 1)), 'day');
    return {
      locale: loc,
      currency: currencyFmt,
      compact: compactFmt,
      cardinalCategory: cardinalRule.select(num),
      ordinalCategory: ordinalRule.select(Math.trunc(num)),
      allCardinalCategories: cardinalRule.resolvedOptions().pluralCategories,
      relativeSample: relDays,
    };
  });

  return { number: num, currency: cur, rows };
}

export function inspectPluralLocale(locale = 'ru-RU', samples = [0, 1, 2, 3, 5, 11, 21, 100]) {
  const loc = String(locale || 'en-US').trim();
  const cardinal = new Intl.PluralRules(loc, { type: 'cardinal' });
  const ordinal = new Intl.PluralRules(loc, { type: 'ordinal' });
  const requiredCategories = cardinal.resolvedOptions().pluralCategories;
  const ordinalCategories = ordinal.resolvedOptions().pluralCategories;

  const sampleList = Array.isArray(samples)
    ? samples.map(Number).filter(Number.isFinite)
    : String(samples).split(',').map((x) => Number(x.trim())).filter(Number.isFinite);

  const mappings = sampleList.map((n) => ({
    value: n,
    cardinal: cardinal.select(n),
    ordinal: ordinal.select(Math.trunc(n)),
  }));

  return {
    locale: cardinal.resolvedOptions().locale,
    requiredCategories,
    ordinalCategories,
    mappings,
  };
}

export function auditIcuPluralMessage(locale, icuMessage) {
  const info = inspectPluralLocale(locale, [0, 1, 2, 5]);
  const msg = String(icuMessage ?? '');
  const present = new Set();
  const branchRe = /\b(zero|one|two|few|many|other)\s*\{/g;
  let m;
  while ((m = branchRe.exec(msg)) !== null) {
    present.add(m[1]);
  }
  const missing = info.requiredCategories.filter((cat) => !present.has(cat));
  const extra = [...present].filter((cat) => !info.requiredCategories.includes(cat));

  const skeleton = `{count, plural, ${info.requiredCategories.map((c) => `${c} {# items}`).join(' ')}}`;
  return {
    locale: info.locale,
    valid: missing.length === 0 && present.has('other'),
    requiredCategories: info.requiredCategories,
    presentCategories: [...present],
    missingCategories: missing,
    unusedCategories: extra,
    suggestedSkeleton: skeleton,
  };
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { auditIcuPluralMessage, formatLocaleMatrix, inspectPluralLocale } from '../src/cldr-core.mjs';

test('formatLocaleMatrix formats currency, compact numbers and plural forms across 8 locales', () => {
  const res = formatLocaleMatrix({ number: 1250000, currency: 'USD' });
  assert.equal(res.rows.length, 8);
  const zh = res.rows.find((r) => r.locale === 'zh-CN');
  assert.equal(zh.cardinalCategory, 'other');
});

test('inspectPluralLocale and auditIcuPluralMessage detect all 6 Arabic CLDR plural forms', () => {
  const ar = inspectPluralLocale('ar-SA', [0, 1, 2, 5, 15, 100]);
  assert.equal(ar.requiredCategories.length, 6);

  const incomplete = auditIcuPluralMessage('ru-RU', '{count, plural, one {# file} other {# files}}');
  assert.equal(incomplete.valid, false);
  assert.ok(incomplete.missingCategories.includes('few'));
  assert.ok(incomplete.missingCategories.includes('many'));
});

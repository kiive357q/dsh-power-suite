import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { diffI18n, extractPlaceholders, inspectUnicode, stripSuspiciousUnicode } from '../src/unicode-core.mjs';
import { apply } from '../src/index.mjs';

test('inspectUnicode detects surrogate emoji, BiDi, zero-width, tag smuggling & Cyrillic homoglyphs', () => {
  const sample = `p\u0430y\u200B\u202E\u{E0041}🚀`;
  const rep = inspectUnicode(sample);
  assert.equal(rep.codepointCount, 7);
  assert.equal(rep.homoglyphCount, 1);
  assert.equal(rep.zeroWidthCount, 1);
  assert.equal(rep.bidiCount, 1);
  assert.equal(rep.tagCount, 1);
  assert.equal(rep.suspiciousCount, 4);
  assert.equal(rep.hasAnomalies, true);
  assert.equal(rep.codepoints[6].utf8Bytes, 4);
  assert.equal(rep.codepoints[6].hex, 'U+1F680');

  const stripped = stripSuspiciousUnicode(sample);
  assert.equal(stripped.removed, 3);
  assert.equal(stripped.clean, 'p\u0430y🚀');
});

test('diffI18n detects missing, extra, empty keys & placeholder mismatches', () => {
  assert.deepEqual(extractPlaceholders('Hi {name}, {{count}} items (%d)'), ['%d', 'count', 'name']);
  const diff = diffI18n(
    { nav: { home: 'Home', about: 'About' }, greet: 'Hello {name}!', blankTest: 'Non-empty' },
    { nav: { home: '首页', old: 'Legacy' }, greet: '你好 {user}！', blankTest: '   ' },
  );
  assert.equal(diff.baseCount, 4);
  assert.equal(diff.targetCount, 4);
  assert.deepEqual(diff.missing, ['nav.about']);
  assert.deepEqual(diff.extra, ['nav.old']);
  assert.deepEqual(diff.empty, ['blankTest']);
  assert.equal(diff.placeholderMismatches.length, 1);
  assert.equal(diff.placeholderMismatches[0].key, 'greet');
  assert.equal(diff.coveragePct, 50);
});

test('slash commands /unicode-inspect and /i18n-diff execute end-to-end', async () => {
  const cmds = new Map();
  const ctx = {
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  };
  await apply(ctx);

  const uRes = await cmds.get('unicode-inspect').handler({ rawInput: 'ab\u202Ec' });
  assert.equal(uRes.kind, 'success');
  assert.match(uRes.text, /BiDi=1/);

  const dir = await mkdtemp(join(tmpdir(), 'dsh-uni-'));
  try {
    const f1 = join(dir, 'en.json');
    const f2 = join(dir, 'zh.json');
    await writeFile(f1, JSON.stringify({ a: 'Hi {x}', b: 'Bye' }));
    await writeFile(f2, JSON.stringify({ a: '嗨 {y}' }));
    const dRes = await cmds.get('i18n-diff').handler({ rawInput: `${f1} ${f2}` });
    assert.equal(dRes.kind, 'success');
    assert.match(dRes.text, /Missing \(1\): b/);
    assert.match(dRes.text, /Placeholder Mismatches \(1\)/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

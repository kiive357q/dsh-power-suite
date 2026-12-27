import test from 'node:test';
import assert from 'node:assert/strict';
import semver from 'semver';
import { install } from './archive.mjs';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { create } from 'tar';

test('default prerelease handling', () => {
  const range = '>=0.2.2-rc.5 <0.3.0';
  for (const v of ['0.2.1-rc.2', '0.2.3-alpha.4', '0.3.0-rc.5', '0.3.0'])
    assert(!semver.satisfies(v, range));
  for (const v of ['0.2.2-rc.5', '0.2.2', '0.2.3'])
    assert(semver.satisfies(v, range));
});

test('reject unsafe package names and unexpected tar members before writing', () => {
  const root = mkdtempSync(join(tmpdir(), 'archive-'));
  try {
    assert.throws(
      () => install(root, root, { name: '../outside' }),
      /regular expression/,
    );
    mkdirSync(join(root, '.cache/packs'), { recursive: true });
    mkdirSync(join(root, 'package'));
    writeFileSync(join(root, 'package', '.env'), 'synthetic');
    create(
      {
        sync: true,
        gzip: true,
        cwd: root,
        file: join(root, '.cache/packs/dsh-test-1.0.0.tgz'),
      },
      ['package/.env'],
    );
    assert.throws(
      () => install(root, root, { name: 'dsh-test', version: '1.0.0' }),
      /regular expression/,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
import { mergeUI } from './ui-report.mjs';
import { cases, requests } from './interactions.mjs';
import catalog from '../CATALOG.json' with { type: 'json' };

test('each catalog panel has a scoped interaction and offline responses target declared routes', () => {
  assert.deepEqual(
    Object.keys(cases).sort(),
    catalog.plugins.map((p) => p.name.slice(4)).sort(),
  );
  for (const p of catalog.plugins) {
    const key = p.name.slice(4);
    const [pattern, ...steps] = cases[key];
    assert(pattern instanceof RegExp && steps.length);
    if (requests[key])
      assert(
        p.httpRoutes.some((route) =>
          requests[key].split(' ')[1].startsWith(route + '/'),
        ),
        key,
      );
  }
});

test('mount alone, console errors and missing panels cannot pass as interactions', () => {
  const rows = ['a', 'b', 'c', 'd'].map((name) => ({ name }));
  const base = { domain: 'test', mount: true, modal: true, errors: 0 };
  const results = [
    { ...base, name: 'a' },
    { ...base, name: 'b', ui: true, kind: 'local', errors: 1 },
    { ...base, name: 'c', ui: true, kind: 'offline-error' },
  ];
  const summary = mergeUI(rows, results);
  assert.deepEqual(
    [
      summary.local,
      summary.offline,
      summary.failed,
      summary.skipped,
      summary.errors,
    ],
    [0, 1, 2, 1, 1],
  );
  assert.throws(() => mergeUI(rows, [...results, results[0]]), /duplicate/);
  assert.throws(() => mergeUI(rows, [{ name: 'unknown' }]), /unknown/);
});

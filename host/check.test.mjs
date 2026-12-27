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

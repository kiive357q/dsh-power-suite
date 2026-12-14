import test from 'node:test';
import assert from 'node:assert/strict';
import { compareSemver, computeBumps, evaluateVersions, satisfiesSemver } from '../src/semver-core.mjs';
import { apply } from '../src/index.mjs';

test('SemVer 2.0.0 comparator and range evaluator handle ^, ~, hyphen, OR & prerelease rules', () => {
  assert.equal(compareSemver('1.0.0-alpha.2', '1.0.0-alpha.10'), -1);
  assert.equal(compareSemver('1.0.0-rc.1', '1.0.0'), -1);

  assert.equal(satisfiesSemver('1.4.9', '^1.2.3'), true);
  assert.equal(satisfiesSemver('2.0.0', '^1.2.3'), false);
  assert.equal(satisfiesSemver('0.2.5', '^0.2.3'), true);
  assert.equal(satisfiesSemver('0.3.0', '^0.2.3'), false);
  assert.equal(satisfiesSemver('1.2.9', '~1.2.3'), true);
  assert.equal(satisfiesSemver('1.3.0', '~1.2.3'), false);
  assert.equal(satisfiesSemver('2.1.0', '1.2.0 - 2.3.0'), true);
  assert.equal(satisfiesSemver('0.2.2-rc.5', '>=0.2.2-rc.5 <0.3.0'), true);
  assert.equal(satisfiesSemver('0.2.2-rc.4', '>=0.2.2-rc.5 <0.3.0'), false);
  assert.equal(satisfiesSemver('0.2.3-alpha.1', '>=0.2.2-rc.5 <0.3.0'), false);
  assert.equal(satisfiesSemver('0.2.3-alpha.1', '>=0.2.2-rc.5 <0.3.0', { includePrerelease: true }), true);

  const ev = evaluateVersions(['0.2.1', '0.2.2-rc.5', '0.2.4', '0.3.0'], '>=0.2.2-rc.5 <0.3.0');
  assert.equal(ev.maxSatisfying, '0.2.4');
  assert.equal(ev.matchedCount, 2);

  assert.deepEqual(computeBumps('1.2.3'), {
    current: '1.2.3',
    patch: '1.2.4',
    minor: '1.3.0',
    major: '2.0.0',
    prerelease: '1.2.4-rc.1',
  });
});

test('host plugin serves /semver-check and /semver-sort slash commands', async () => {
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

  const ok = await cmds.get('semver-check').handler({ rawInput: '0.2.2-rc.5 >=0.2.2-rc.5 <0.3.0' });
  assert.equal(ok.kind, 'success');
  assert.match(ok.text, /SATISFIES/);

  const sorted = await cmds.get('semver-sort').handler({ rawInput: '1.0.0-rc.1 2.0.0 1.0.0 0.9.9' });
  assert.equal(sorted.kind, 'success');
  assert.match(sorted.text, /2\.0\.0 > 1\.0\.0 > 1\.0\.0-rc\.1 > 0\.9\.9/);
});

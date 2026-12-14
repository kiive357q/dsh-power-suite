import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeJwtOffline, evaluateCron, runRegexTest } from '../src/lab-core.mjs';
import { apply } from '../src/index.mjs';

test('regex tester, 5-field cron evaluator, and offline JWT decoder work accurately', () => {
  const rx = runRegexTest('v(\\d+)\\.(\\d+)', 'g', 'Ships v1.2 and v3.4', 'release-$1-$2');
  assert.equal(rx.ok, true);
  assert.equal(rx.count, 2);
  assert.deepEqual(rx.matches[0].groups, ['1', '2']);
  assert.equal(rx.replaced, 'Ships release-1-2 and release-3-4');

  const cr = evaluateCron('*/15 9 * * *', { count: 4, fromDate: new Date('2026-12-14T08:50:00Z') });
  assert.equal(cr.ok, true);
  assert.equal(cr.nextRuns.length, 4);
  assert.ok(cr.nextRuns[0].includes('09:00:00'));
  assert.ok(cr.nextRuns[1].includes('09:15:00'));

  const hdr = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const pay = Buffer.from(JSON.stringify({ sub: 'user-42', exp: 2000000000 })).toString('base64url');
  const jwt = decodeJwtOffline(`${hdr}.${pay}.sig`, 1700000000);
  assert.equal(jwt.ok, true);
  assert.equal(jwt.payload.sub, 'user-42');
  assert.equal(jwt.expired, false);
});

test('host plugin registers /cron, /regex, and /jwt zero-token commands', async () => {
  const cmds = new Map();
  const ctx = {
    webServer: { register: () => () => {} },
    effect: (fn) => fn(),
    inject: (_deps, fn) => fn({
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
      effect: (f) => f(),
    }),
  };
  await apply(ctx);
  assert.equal((await cmds.get('cron').handler({ rawInput: '0 9 * * 1-5' })).kind, 'success');
  assert.equal((await cmds.get('regex').handler({ rawInput: '(\\d+) :: id=7 and id=88' })).kind, 'success');
  const hdr = Buffer.from('{"alg":"none"}').toString('base64url');
  const pay = Buffer.from('{"role":"dev"}').toString('base64url');
  assert.equal((await cmds.get('jwt').handler({ rawInput: `${hdr}.${pay}.sig` })).kind, 'success');
});

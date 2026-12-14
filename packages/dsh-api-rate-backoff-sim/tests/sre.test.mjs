import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSlaBudget, simulateBackoff } from '../src/sre-core.mjs';
import { apply } from '../src/index.mjs';

test('computeSlaBudget & simulateBackoff calculate exact error budgets and retry caps', () => {
  const sla = computeSlaBudget('99.9');
  assert.equal(sla.failedPerMillionReq, 1000);

  const bo = simulateBackoff({ baseMs: 100, maxMs: 500, attempts: 4 });
  assert.deepEqual(bo.steps.map((s) => s.ceilingMs), [100, 200, 400, 500]);
  assert.equal(bo.maxCumulativeMs, 1200);
});

test('host plugin serves /sla and /backoff slash commands', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const s = await cmds.get('sla').handler({ rawInput: '99.99' });
  assert.equal(s.kind, 'success');
  assert.match(s.text, /100/);

  const b = await cmds.get('backoff').handler({ rawInput: '100 1000 3' });
  assert.equal(b.kind, 'success');
  assert.match(b.text, /700ms/);
});

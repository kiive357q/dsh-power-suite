import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeMatrix, computeStats, evalMathExpr } from '../src/math-core.mjs';
import { apply } from '../src/index.mjs';

test('safe recursive-descent math parser, descriptive stats & matrix determinant work accurately', () => {
  assert.equal(evalMathExpr('2^3^2'), 512);
  assert.equal(evalMathExpr('(10 + 5) * sqrt(16) / 3'), 20);
  assert.ok(Math.abs(evalMathExpr('sin(pi / 2) + log2(8)') - 4) < 1e-9);
  assert.throws(() => evalMathExpr('process.exit(1)'));

  const s = computeStats('10, 20, 30, 40, 50');
  assert.equal(s.count, 5);
  assert.equal(s.mean, 30);
  assert.equal(s.median, 30);
  assert.equal(s.iqr, 20);

  const m = analyzeMatrix('2 1 0\n1 3 1\n0 1 2');
  assert.equal(m.shape, '3x3');
  assert.equal(m.trace, 7);
  assert.equal(m.determinant, 8);
});

test('host plugin serves /calc and /stats slash commands', async () => {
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

  const c = await cmds.get('calc').handler({ rawInput: 'log2(1024) * 4' });
  assert.equal(c.kind, 'success');
  assert.match(c.text, /= 40$/);

  const s = await cmds.get('stats').handler({ rawInput: '2 4 6 8' });
  assert.equal(s.kind, 'success');
  assert.match(s.text, /Mean=5/);
});

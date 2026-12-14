import test from 'node:test';
import assert from 'node:assert/strict';
import { computeFluidClamp, convertPxRem, generateLayoutCode } from '../src/csslab-core.mjs';
import { apply } from '../src/index.mjs';

test('computeFluidClamp, convertPxRem & generateLayoutCode produce exact responsive values', () => {
  const c = computeFluidClamp({ minPx: 16, maxPx: 32, minVw: 320, maxVw: 1280, rootPx: 16 });
  assert.equal(c.minRem, 1);
  assert.equal(c.maxRem, 2);
  assert.match(c.expression, /^clamp\(1rem, /);

  const pr = convertPxRem(24, 16);
  assert.equal(pr.rem, '1.5rem');
  assert.match(pr.tailwindSpacing, /p-6/);

  const g = generateLayoutCode({ mode: 'grid', minColPx: 240, gapPx: 16 });
  assert.match(g.css, /auto-fit/);
});

test('host plugin serves /css-clamp and /px-rem slash commands', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const c1 = await cmds.get('css-clamp').handler({ rawInput: '16 32 400 1200' });
  assert.equal(c1.kind, 'success');
  assert.match(c1.text, /^clamp\(/);

  const c2 = await cmds.get('px-rem').handler({ rawInput: '32' });
  assert.equal(c2.kind, 'success');
  assert.match(c2.text, /2rem/);
});

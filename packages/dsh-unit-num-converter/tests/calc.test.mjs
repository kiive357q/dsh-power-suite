import test from 'node:test';
import assert from 'node:assert/strict';
import { convertBytes, convertRadix, estimateLlmVram } from '../src/calc-core.mjs';
import { apply } from '../src/index.mjs';

test('BigInt radix, byte conversions, and LLM VRAM estimator produce accurate engineering values', () => {
  const r = convertRadix('0xFF');
  assert.equal(r.dec, '255');
  assert.equal(r.bin, '0b11111111');
  assert.equal(r.oct, '0o377');

  const b = convertBytes(1, 'GiB');
  assert.equal(b.bytes, 1073741824);
  assert.equal(b.MiB, 1024);

  const v8 = estimateLlmVram({ paramsB: 8, quantBits: 4.5, contextK: 8 });
  assert.ok(v8.weightsGiB > 4 && v8.weightsGiB < 5.5);
  assert.ok(v8.totalGiB > v8.weightsGiB);
});

test('host plugin serves /unit-calc-api and /radix, /vram commands', async () => {
  let route;
  const cmds = new Map();
  const ctx = {
    webServer: { register: (r) => { route = r; return () => {}; } },
    effect: (fn) => fn(),
    inject: (_deps, fn) => fn({
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
      effect: (f) => f(),
    }),
  };
  await apply(ctx);

  const rx = await cmds.get('radix').handler({ rawInput: '256' });
  assert.equal(rx.kind, 'success');
  assert.ok(rx.text.includes('0x100'));

  const vr = await cmds.get('vram').handler({ rawInput: '32 4.5 16' });
  assert.equal(vr.kind, 'success');
  assert.ok(vr.text.includes('32B'));

  let status, body;
  await route.handler(
    { method: 'GET', url: '/unit-calc-api/vram?paramsB=7&bits=4&ctxK=8' },
    { writeHead: (c) => { status = c; }, end: (v) => { body = JSON.parse(v); } },
  );
  assert.equal(status, 200);
  assert.equal(body.paramsB, 7);
});

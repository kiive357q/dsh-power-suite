import test from 'node:test';
import assert from 'node:assert/strict';
import { checkContrast, generateTonalScale, hslToHex, parseHex, rgbToHsl } from '../src/color-core.mjs';
import { apply } from '../src/index.mjs';

test('color math computes exact WCAG 2.1 contrast ratios and 11-step tonal palettes', () => {
  assert.equal(checkContrast('#000000', '#ffffff').ratio, 21);
  assert.equal(checkContrast('#ffffff', '#ffffff').ratio, 1);
  assert.equal(checkContrast('#e6edf8', '#0f172a').aaaNormal, true);
  assert.equal(parseHex('#0af').hex, '#00aaff');

  const hsl = rgbToHsl(59, 130, 246);
  assert.ok(hsl.h >= 210 && hsl.h <= 220);
  assert.match(hslToHex(217, 91, 60), /^#[0-9a-f]{6}$/);

  const pal = generateTonalScale('#3b82f6', 'primary');
  assert.equal(pal.scale.length, 11);
  assert.ok(pal.cssVars.includes('--primary-500:'));
});

test('host plugin serves /color-studio-api and /contrast, /palette commands', async () => {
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

  const c = await cmds.get('contrast').handler({ rawInput: '#ffffff #000000' });
  assert.equal(c.kind, 'success');
  assert.ok(c.text.includes('21:1'));

  const p = await cmds.get('palette').handler({ rawInput: '#10b981 emerald' });
  assert.equal(p.kind, 'success');
  assert.ok(p.text.includes('--emerald-500'));

  let status, body;
  await route.handler(
    { method: 'GET', url: '/color-studio-api/contrast?fg=%23ffffff&bg=%23000000' },
    { writeHead: (code) => { status = code; }, end: (v) => { body = JSON.parse(v); } },
  );
  assert.equal(status, 200);
  assert.equal(body.ratio, 21);
});

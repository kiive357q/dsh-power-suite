import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { sanitizeAndOptimizeSvg, svgToDataUri, svgToReactJsx } from '../src/svg-core.mjs';
import { apply } from '../src/index.mjs';

test('SVG sanitizer strips scripts/event handlers and converts attributes to React JSX', () => {
  const dirty = '<svg viewBox="0 0 24 24" onclick="alert(1)" stroke-width="2" class="ic"><script>evil()</script><path d="M0 0" /></svg>';
  const res = sanitizeAndOptimizeSvg(dirty);
  assert.equal(res.ok, true);
  assert.ok(!res.svg.includes('<script'));
  assert.ok(!res.svg.includes('onclick'));
  assert.ok(res.warnings.length >= 2);

  const jsx = svgToReactJsx(dirty, 'SafeIcon');
  assert.ok(jsx.includes('export function SafeIcon(props)'));
  assert.ok(jsx.includes('strokeWidth="2"'));
  assert.ok(jsx.includes('className="ic"'));
  assert.ok(svgToDataUri(dirty).startsWith('data:image/svg+xml;utf8,'));
});

test('host plugin serves /svg-lab-api/read and /svg-clean, /svg-jsx commands', async () => {
  await mkdir('.cache', { recursive: true });
  const dir = await mkdtemp(resolve('.cache/svg-test-'));
  const file = join(dir, 'icon.svg');
  await writeFile(file, '<svg viewBox="0 0 16 16" stroke-linecap="round"><circle cx="8" cy="8" r="6"/></svg>', 'utf8');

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

  const c1 = await cmds.get('svg-clean').handler({ rawInput: file });
  assert.equal(c1.kind, 'success');
  assert.ok(c1.text.includes('<circle'));

  const c2 = await cmds.get('svg-jsx').handler({ rawInput: `${file} DotIcon` });
  assert.equal(c2.kind, 'success');
  assert.ok(c2.text.includes('strokeLinecap="round"'));
  assert.ok(c2.text.includes('export function DotIcon'));

  let status, body;
  await route.handler(
    { method: 'GET', url: `/svg-lab-api/read?file=${encodeURIComponent(file)}` },
    { writeHead: (c) => { status = c; }, end: (v) => { body = JSON.parse(v); } },
  );
  assert.equal(status, 200);
  assert.equal(body.viewBox, '0 0 16 16');
});

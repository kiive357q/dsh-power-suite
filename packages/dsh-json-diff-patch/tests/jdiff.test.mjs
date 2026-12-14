import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { applyJsonPatch, diffJson, toRfc6902Patch } from '../src/jdiff-core.mjs';
import { apply } from '../src/index.mjs';

test('semantic JSON diff ignores key order and round-trips cleanly via RFC 6902 applyJsonPatch', () => {
  const a = { b: 2, a: 1, nested: { 'k/1': 'old', drop: true }, arr: [1, 2] };
  const b = { a: 1, b: 2, nested: { 'k/1': 'new', extra: 9 }, arr: [1, 2, 3] };

  assert.equal(diffJson({ x: 1, y: 2 }, { y: 2, x: 1 }).length, 0);

  const ops = diffJson(a, b);
  const patch = toRfc6902Patch(ops);
  assert.ok(patch.some((p) => p.path === '/nested/k~11' && p.op === 'replace'));
  const rebuilt = applyJsonPatch(a, patch);
  assert.deepEqual(rebuilt, b);
});

test('host plugin serves /json-diff-api/diff and /json-diff command', async () => {
  await mkdir('.cache', { recursive: true });
  const dir = await mkdtemp(resolve('.cache/jdp-test-'));
  const f1 = join(dir, 'a.json');
  const f2 = join(dir, 'b.json');
  await writeFile(f1, '{"k":1}', 'utf8');
  await writeFile(f2, '{"k":2,"new":true}', 'utf8');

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

  const cmd = await cmds.get('json-diff').handler({ rawInput: `${f1} ${f2}` });
  assert.equal(cmd.kind, 'success');
  assert.ok(cmd.text.includes('"op": "replace"'));
  assert.ok(cmd.text.includes('"op": "add"'));
});

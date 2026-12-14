import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { analyzeSourceHealth } from '../src/health-core.mjs';
import { apply } from '../src/index.mjs';

test('analyzeSourceHealth measures cyclomatic complexity, Python indent depth & TODO markers', () => {
  const js = '// FIXME: refactor\nfunction run(x) {\n  if (x > 0 && x < 10) {\n    for (let i=0;i<x;i++) { return i; }\n  }\n}';
  const r = analyzeSourceHealth(js, 'run.js');
  assert.ok(r.cyclomaticComplexity >= 4);
  assert.equal(r.maxNesting, 3);
  assert.equal(r.debtCount, 1);

  const py = 'def f(x):\n    if x:\n        while True:\n            break\n';
  const rp = analyzeSourceHealth(py, 'app.py');
  assert.equal(rp.maxNesting, 3);
});

test('host plugin serves /code-health slash command', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const dir = await mkdtemp(join(tmpdir(), 'dsh-hlh-'));
  try {
    const f = join(dir, 'mod.ts');
    await writeFile(f, '// TODO: add cache\nexport const f = (a) => a ? 1 : 0;\n');
    const out = await cmds.get('code-health').handler({ rawInput: f });
    assert.equal(out.kind, 'success');
    assert.match(out.text, /Cyclomatic Complexity=/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

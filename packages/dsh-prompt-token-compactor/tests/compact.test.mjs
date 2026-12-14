import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { jsonToToon } from '../src/compact-core.mjs';
import { apply } from '../src/index.mjs';

test('jsonToToon prunes nulls and compresses repetitive JSON arrays by >40%', () => {
  const sample = JSON.stringify([
    { userId: 1, role: 'admin', empty: null },
    { userId: 2, role: 'member', empty: null },
    { userId: 3, role: 'viewer', empty: '' },
  ], null, 2);
  const r = jsonToToon(sample, { pruneNulls: true });
  assert.match(r.compact, /^@table\[3\]\{userId,role\}:/);
  assert.ok(r.savedPct > 40);
});

test('host plugin serves /compact-json slash command', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const dir = await mkdtemp(join(tmpdir(), 'dsh-toon-'));
  try {
    const f = join(dir, 'rows.json');
    await writeFile(f, JSON.stringify([{ a: 1, b: 'x' }, { a: 2, b: 'y' }], null, 2));
    const out = await cmds.get('compact-json').handler({ rawInput: f });
    assert.equal(out.kind, 'success');
    assert.match(out.text, /@table\[2\]/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

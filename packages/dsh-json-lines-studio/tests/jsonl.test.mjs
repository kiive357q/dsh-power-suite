import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { analyzeJsonl, extractFieldValues, jsonArrayToJsonl, jsonlToJsonArray } from '../src/jsonl-core.mjs';
import { apply } from '../src/index.mjs';

test('analyzeJsonl detects SFT chats, malformed lines & converts JSONL <-> Array cleanly', () => {
  const raw = '{"id":1,"messages":[{"role":"user","content":"hi"},{"role":"assistant","content":"yo"}]}\n{broken}\n{"id":2}';
  const r = analyzeJsonl(raw);
  assert.equal(r.recordCount, 2);
  assert.equal(r.errorCount, 1);
  assert.equal(r.errors[0].line, 2);
  assert.equal(r.sftRecords, 1);
  assert.deepEqual(extractFieldValues(r.records, 'id'), [1, 2]);

  const jl = jsonArrayToJsonl('[{"a":1},{"a":2}]');
  assert.equal(JSON.parse(jsonlToJsonArray(jl)).length, 2);
});

test('host plugin serves /jsonl-check and /jsonl-sample slash commands', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const dir = await mkdtemp(join(tmpdir(), 'dsh-jsonl-'));
  try {
    const f = join(dir, 'train.jsonl');
    await writeFile(f, '{"id":"a","messages":[{"role":"user","content":"q"}]}\n{"id":"b"}\n');
    const c1 = await cmds.get('jsonl-check').handler({ rawInput: f });
    assert.equal(c1.kind, 'success');
    assert.match(c1.text, /Records: 2/);
    assert.match(c1.text, /Chat SFT Records: 1/);

    const c2 = await cmds.get('jsonl-sample').handler({ rawInput: `${f} 1` });
    assert.equal(c2.kind, 'success');
    assert.match(c2.text, /"id": "a"/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

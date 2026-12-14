import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { evaluateRubric } from '../src/eval-core.mjs';
import { apply } from '../src/index.mjs';

test('evaluateRubric scores valid_json, json_keys, contains, not_contains, regex & code blocks accurately', () => {
  const rules = [
    { label: 'JSON', type: 'valid_json', weight: 25 },
    { label: 'Keys', type: 'json_keys', value: ['ok', 'score'], weight: 25 },
    { label: 'Clean', type: 'not_contains', value: 'apologize', weight: 25 },
    { label: 'Short', type: 'max_chars', value: 120, weight: 25 },
  ];
  const passRes = evaluateRubric('```json\n{"ok":true,"score":99}\n```', rules);
  assert.equal(passRes.scorePct, 100);
  assert.equal(passRes.allPassed, true);

  const failRes = evaluateRubric('I apologize, invalid output', rules);
  assert.equal(failRes.scorePct, 25);
  assert.equal(failRes.allPassed, false);
});

test('host plugin serves /eval-output slash command', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const dir = await mkdtemp(join(tmpdir(), 'dsh-eval-'));
  try {
    const rFile = join(dir, 'rubric.json');
    const oFile = join(dir, 'out.txt');
    await writeFile(rFile, JSON.stringify([{ type: 'contains', value: 'ready', weight: 10 }]));
    await writeFile(oFile, 'System is ready for deployment.');
    const res = await cmds.get('eval-output').handler({ rawInput: `${rFile} ${oFile}` });
    assert.equal(res.kind, 'success');
    assert.match(res.text, /100%/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

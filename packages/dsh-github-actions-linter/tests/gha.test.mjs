import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { auditWorkflowYaml } from '../src/gha-core.mjs';
import { apply } from '../src/index.mjs';

test('auditWorkflowYaml catches script injection, pwn-request, unpinned actions & missing permissions', () => {
  const risky = `name: Risky
on: [pull_request_target]
permissions: write-all
jobs:
  ci:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          ref: \${{ github.event.pull_request.head.sha }}
      - run: echo "\${{ github.event.issue.title }}"`;
  const r = auditWorkflowYaml(risky);
  const rules = new Set(r.findings.map((f) => f.rule));
  assert.ok(rules.has('GHA_SCRIPT_INJECTION'));
  assert.ok(rules.has('GHA_PWN_REQUEST'));
  assert.ok(rules.has('GHA_WRITE_ALL'));
  assert.ok(rules.has('GHA_UNPINNED_ACTION'));
  assert.ok(rules.has('GHA_NO_TIMEOUT'));

  const safe = `name: Hardened
on: [push]
permissions:
  contents: read
concurrency:
  group: ci-\${{ github.ref }}
  cancel-in-progress: true
jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@b4ffde65f46336ab88eb53be808477a3936bae11`;
  const ok = auditWorkflowYaml(safe);
  assert.equal(ok.score, 100);
  assert.equal(ok.grade, 'A');
});

test('host plugin serves /gha-audit slash command', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const dir = await mkdtemp(join(tmpdir(), 'dsh-gha-'));
  try {
    const f = join(dir, 'ci.yml');
    await writeFile(f, 'on: [push]\njobs:\n  t:\n    steps:\n      - uses: actions/checkout@v4\n');
    const out = await cmds.get('gha-audit').handler({ rawInput: f });
    assert.match(out.text, /GHA_UNPINNED_ACTION/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

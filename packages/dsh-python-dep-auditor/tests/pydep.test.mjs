import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { auditPythonDeps } from '../src/pydep-core.mjs';
import { apply } from '../src/index.mjs';

test('auditPythonDeps detects PEP 503 normalized duplicates, extra-index-url & unpinned specs', () => {
  const r = auditPythonDeps('--extra-index-url https://priv.test/simple\nmy_pkg==1.0\nmy-pkg==1.1\nrequests\n');
  const rules = new Set(r.findings.map((f) => f.rule));
  assert.ok(rules.has('PY_EXTRA_INDEX_CONFUSION'));
  assert.ok(rules.has('PY_DUPLICATE_PKG'));
  assert.ok(rules.has('PY_UNPINNED'));
  assert.match(r.uvCmd, /^uv add /);
});

test('host plugin serves /py-deps slash command on pyproject.toml', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const dir = await mkdtemp(join(tmpdir(), 'dsh-pydep-'));
  try {
    const f = join(dir, 'pyproject.toml');
    await writeFile(f, '[project]\ndependencies = ["fastapi==0.115.6", "httpx==0.28.1"]\n');
    const out = await cmds.get('py-deps').handler({ rawInput: f });
    assert.equal(out.kind, 'success');
    assert.match(out.text, /Pinned=2/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

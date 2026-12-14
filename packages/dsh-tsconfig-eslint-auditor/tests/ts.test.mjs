import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { auditTsConfig } from '../src/ts-core.mjs';
import { apply } from '../src/index.mjs';

test('auditTsConfig parses JSONC comments/trailing commas & scores strictness cleanly', () => {
  const legacy = `{
    // legacy config
    "compilerOptions": { "target": "ES5", "moduleResolution": "node", }
  }`;
  const r = auditTsConfig(legacy);
  const rules = new Set(r.findings.map((f) => f.rule));
  assert.ok(rules.has('TS_NO_STRICT'));
  assert.ok(rules.has('TS_LEGACY_TARGET'));
  assert.ok(rules.has('TS_LEGACY_MODRES'));

  const modern = JSON.stringify({
    compilerOptions: {
      strict: true,
      noUncheckedIndexedAccess: true,
      isolatedModules: true,
      skipLibCheck: true,
      forceConsistentCasingInFileNames: true,
      target: 'ES2022',
      moduleResolution: 'Bundler',
    },
  });
  const ok = auditTsConfig(modern);
  assert.equal(ok.score, 100);
  assert.equal(ok.grade, 'A');
});

test('host plugin serves /ts-audit slash command', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const dir = await mkdtemp(join(tmpdir(), 'dsh-ts-'));
  try {
    const f = join(dir, 'tsconfig.json');
    await writeFile(f, '{ /* ok */ "compilerOptions": { "strict": true } }\n');
    const out = await cmds.get('ts-audit').handler({ rawInput: f });
    assert.equal(out.kind, 'success');
    assert.match(out.text, /tsconfig Audit:/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

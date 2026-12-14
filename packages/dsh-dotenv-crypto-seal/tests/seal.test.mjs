import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sealPayload, unsealPayload } from '../src/seal-core.mjs';
import { apply } from '../src/index.mjs';

test('AES-256-GCM PBKDF2 sealPayload round-trips and rejects wrong passphrases', async () => {
  const env = await sealPayload('PORT=4000\nMODE=strict', 'correct-horse-battery', 15_000);
  assert.match(env, /^dsh-seal:v1:/);
  assert.equal(await unsealPayload(env, 'correct-horse-battery'), 'PORT=4000\nMODE=strict');
  await assert.rejects(() => unsealPayload(env, 'wrong-passphrase-123'), /Authentication failed/);
});

test('host plugin /seal-file and /unseal-file operate on files without echoing plaintext', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const dir = await mkdtemp(join(tmpdir(), 'dsh-seal-'));
  try {
    const src = join(dir, 'cfg.env');
    const sealed = join(dir, 'cfg.seal');
    const restored = join(dir, 'cfg.out');
    await writeFile(src, 'APP_MODE=prod\n');

    const s = await cmds.get('seal-file').handler({ rawInput: `${src} ${sealed} strongpass123` });
    assert.equal(s.kind, 'success');
    assert.ok(!s.text.includes('APP_MODE=prod'));

    const u = await cmds.get('unseal-file').handler({ rawInput: `${sealed} ${restored} strongpass123` });
    assert.equal(u.kind, 'success');
    assert.ok(!u.text.includes('APP_MODE=prod'));
    assert.equal(await readFile(restored, 'utf8'), 'APP_MODE=prod\n');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

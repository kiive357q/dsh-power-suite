import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { rootCertificates } from 'node:tls';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inspectPemDocument } from '../src/pem-node.mjs';
import { apply } from '../src/index.mjs';

test('inspectPemDocument decodes real X.509 cert, public key & redacts private keys', () => {
  const certPem = rootCertificates[0];
  const r = inspectPemDocument(certPem);
  assert.equal(r.certs.length, 1);
  assert.ok(r.certs[0].subject.length > 0);
  assert.match(r.certs[0].fingerprint256, /^[0-9A-F]{2}(:[0-9A-F]{2})+$/);

  const pair = generateKeyPairSync('ed25519');
  const pubPem = pair.publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const privPem = pair.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
  const rKey = inspectPemDocument(`${pubPem}\n${privPem}`);
  assert.equal(rKey.publicKeys.length, 1);
  assert.equal(rKey.publicKeys[0].keyType, 'ed25519');
  assert.equal(rKey.hasPrivateKey, true);
});

test('host plugin serves /cert-info slash command on local PEM file', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const dir = await mkdtemp(join(tmpdir(), 'dsh-pem-'));
  try {
    const f = join(dir, 'root.pem');
    await writeFile(f, rootCertificates[0], 'utf8');
    const out = await cmds.get('cert-info').handler({ rawInput: f });
    assert.equal(out.kind, 'success');
    assert.match(out.text, /SHA-256:/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

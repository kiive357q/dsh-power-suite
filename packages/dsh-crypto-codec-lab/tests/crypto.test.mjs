import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { computeHashes, generateSecret, transformCodec } from '../src/crypto-core.mjs';
import { apply } from '../src/index.mjs';

test('hash, HMAC, codecs, and CSPRNG secret generator produce standard verified outputs', () => {
  const h = computeHashes('abc', 'secret');
  assert.equal(h.digests.sha256, 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(h.hmac.sha256.length, 64);

  const enc = transformCodec('你好 DSH!', 'b64url_enc');
  assert.equal(transformCodec(enc, 'b64url_dec'), '你好 DSH!');
  assert.equal(transformCodec(transformCodec('A=1&B=2', 'hex_enc'), 'hex_dec'), 'A=1&B=2');

  const uuid = generateSecret({ kind: 'uuid' });
  assert.match(uuid.value, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  const pwd = generateSecret({ kind: 'password', length: 32 });
  assert.equal(pwd.value.length, 32);
  assert.ok(pwd.entropyBits > 120);
});

test('host plugin serves /crypto-lab-api and /hash, /gen-secret, /b64 commands', async () => {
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

  const h = await cmds.get('hash').handler({ rawInput: 'abc' });
  assert.equal(h.kind, 'success');
  assert.ok(h.text.includes('ba7816bf8f01cfea'));

  const b = await cmds.get('b64').handler({ rawInput: 'enc hello' });
  assert.equal(b.text, 'aGVsbG8=');

  const g = await cmds.get('gen-secret').handler({ rawInput: 'hex 32' });
  assert.equal(g.kind, 'success');

  let status, body;
  const req = Readable.from([Buffer.from(JSON.stringify({ text: 'hello', op: 'hex_enc' }))]);
  req.method = 'POST';
  req.url = '/crypto-lab-api/codec';
  await route.handler(req, { writeHead: (c) => { status = c; }, end: (v) => { body = JSON.parse(v); } });
  assert.equal(status, 200);
  assert.equal(body.output, '68656c6c6f');
});

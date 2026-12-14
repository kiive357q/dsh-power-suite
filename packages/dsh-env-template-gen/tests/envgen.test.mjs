import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { analyzeDotEnv } from '../src/envgen-core.mjs';
import { apply } from '../src/index.mjs';

test('analyzeDotEnv detects duplicates, preserves safe local defaults, and never echoes secret values', () => {
  const secretVal = 'super_secret_token_value_99887766';
  const sample = [
    '# App config',
    'PORT=4000',
    'DEBUG=true',
    `API_SECRET_KEY=${secretVal}`,
    'DATABASE_URL=postgres://user:pass123@db.internal:5432/prod',
    'PORT=5000',
  ].join('\n');

  const out = analyzeDotEnv(sample);
  assert.equal(out.uniqueKeys, 4);
  assert.equal(out.duplicates.length, 1);
  assert.equal(out.duplicates[0].key, 'PORT');
  assert.equal(out.sensitiveCount, 2);
  assert.equal(JSON.stringify(out).includes(secretVal), false, 'Raw secret must never appear anywhere in output');
  assert.equal(out.exampleTemplate.includes('pass123'), false);
  assert.ok(out.exampleTemplate.includes('PORT=4000'));
  assert.ok(out.exampleTemplate.includes('API_SECRET_KEY=YOUR_API_SECRET_KEY'));
});

test('host plugin serves /env-template-api and /gen-env-example, /env-keys commands', async () => {
  await mkdir('.cache', { recursive: true });
  const ws = await mkdtemp(resolve('.cache/envgen-test-'));
  const secretVal = 'raw_password_must_not_leak';
  await writeFile(join(ws, '.env'), `HOST=127.0.0.1\nJWT_SECRET=${secretVal}\n`, 'utf8');

  const prev = process.env.DSH_ENV_GEN_CWD;
  process.env.DSH_ENV_GEN_CWD = ws;
  try {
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

    const gen = await cmds.get('gen-env-example').handler({ rawInput: '' });
    assert.equal(gen.kind, 'success');
    assert.ok(!gen.text.includes(secretVal));
    assert.ok(gen.text.includes('JWT_SECRET=YOUR_JWT_SECRET'));

    const keys = await cmds.get('env-keys').handler({ rawInput: '' });
    assert.equal(keys.kind, 'success');
    assert.ok(keys.text.includes('JWT_SECRET [secret, masked]'));

    let st, body;
    const req = Readable.from([Buffer.from(JSON.stringify({ cwd: ws }))]);
    req.method = 'POST';
    req.url = '/env-template-api/write-example';
    await route.handler(req, { writeHead: (c) => { st = c; }, end: (v) => { body = JSON.parse(v); } });
    assert.equal(st, 200);
    const written = await readFile(join(ws, '.env.example'), 'utf8');
    assert.ok(!written.includes(secretVal));
    assert.ok(written.includes('JWT_SECRET=YOUR_JWT_SECRET'));
  } finally {
    if (prev === undefined) delete process.env.DSH_ENV_GEN_CWD;
    else process.env.DSH_ENV_GEN_CWD = prev;
  }
});

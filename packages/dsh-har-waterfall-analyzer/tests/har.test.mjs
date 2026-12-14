import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { analyzeHar, sanitizeHar } from '../src/har-core.mjs';
import { apply } from '../src/index.mjs';

test('analyzeHar ranks slowest endpoints & sanitizeHar scrubs Authorization/Cookie headers', () => {
  const har = {
    log: {
      entries: [
        { time: 120, request: { method: 'GET', url: 'https://a.test/fast', headers: [{ name: 'Cookie', value: 'sid=abc' }], cookies: [{ name: 'sid', value: 'abc' }] }, response: { status: 200, bodySize: 512, headers: [] } },
        { time: 950, request: { method: 'POST', url: 'https://a.test/slow', headers: [{ name: 'Authorization', value: 'Bearer xyz' }] }, response: { status: 500, bodySize: 1024, headers: [] } },
      ],
    },
  };
  const a = analyzeHar(har);
  assert.equal(a.totalRequests, 2);
  assert.equal(a.slowest[0].timeMs, 950);
  assert.equal(a.secretHeaderHits, 2);

  const clean = sanitizeHar(har);
  assert.equal(clean.redactedCount, 3);
  assert.ok(!clean.sanitizedJson.includes('Bearer xyz'));
  assert.ok(!clean.sanitizedJson.includes('sid=abc'));
});

test('host plugin serves /har-summary slash command', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const dir = await mkdtemp(join(tmpdir(), 'dsh-har-'));
  try {
    const f = join(dir, 'trace.har');
    await writeFile(f, JSON.stringify({ log: { entries: [{ time: 55, request: { method: 'GET', url: 'https://x.test' }, response: { status: 200, bodySize: 100 } }] } }));
    const out = await cmds.get('har-summary').handler({ rawInput: f });
    assert.equal(out.kind, 'success');
    assert.match(out.text, /55ms/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

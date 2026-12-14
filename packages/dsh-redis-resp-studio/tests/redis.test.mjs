import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeRedisResp, estimateRedisMemory } from '../src/redis-core.mjs';
import { apply } from '../src/index.mjs';

test('encodeRedisResp encodes UTF-8 bulk lengths, warns on KEYS/immortal SET & estimates RAM', () => {
  const r = encodeRedisResp('SET k "你好"');
  assert.equal(r.raw, '*3\r\n$3\r\nSET\r\n$1\r\nk\r\n$6\r\n你好\r\n');
  assert.equal(r.warnings.length, 1);

  const k = encodeRedisResp('KEYS *');
  assert.match(k.warnings[0], /SCAN/);

  const mem = estimateRedisMemory({ type: 'string', keyCount: 10000, avgValBytes: 100 });
  assert.ok(mem.totalBytes > 1_500_000);
});

test('host plugin serves /redis-resp and /redis-mem slash commands', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const c1 = await cmds.get('redis-resp').handler({ rawInput: 'PING' });
  assert.equal(c1.kind, 'success');
  assert.match(c1.text, /\*1\\r\\n/);

  const c2 = await cmds.get('redis-mem').handler({ rawInput: 'hash 50000 128' });
  assert.equal(c2.kind, 'success');
  assert.match(c2.text, /MiB/);
});

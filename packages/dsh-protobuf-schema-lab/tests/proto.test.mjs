import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { emitTypeScriptFromProto, parseProtoSchema } from '../src/proto-core.mjs';
import { apply } from '../src/index.mjs';

test('parseProtoSchema catches duplicate/reserved field numbers, proto3 enum 0 rule & emits TS', () => {
  const bad = `syntax = "proto3";
  enum Bad { A = 1; }
  message Dup { string a = 1; int32 b = 1; bool c = 19005; }`;
  const r = parseProtoSchema(bad);
  assert.equal(r.warnings.length, 3);

  const ok = `syntax = "proto3";
  message User { string id = 1; repeated string roles = 2; map<string, int32> scores = 3; }
  service Auth { rpc Get (User) returns (User); }`;
  const p = parseProtoSchema(ok);
  assert.equal(p.warnings.length, 0);
  assert.equal(p.services[0].rpcs[0].name, 'Get');
  const ts = emitTypeScriptFromProto(p);
  assert.match(ts, /roles: string\[\];/);
  assert.match(ts, /scores: Record<string, number>;/);
});

test('host plugin serves /proto-inspect slash command', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const dir = await mkdtemp(join(tmpdir(), 'dsh-proto-'));
  try {
    const f = join(dir, 'api.proto');
    await writeFile(f, 'syntax = "proto3";\nmessage Ping { string msg = 1; }\n', 'utf8');
    const out = await cmds.get('proto-inspect').handler({ rawInput: f });
    assert.equal(out.kind, 'success');
    assert.match(out.text, /export interface Ping/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

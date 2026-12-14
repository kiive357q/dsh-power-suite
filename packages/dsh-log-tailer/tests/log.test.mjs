import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { detectLevel, redactLine, tailLogFile } from '../src/log-core.mjs';
import { apply } from '../src/index.mjs';

test('log tailer classifies text & JSONL severity, filters lines, and redacts secrets', async () => {
  await mkdir('.cache', { recursive: true });
  const dir = await mkdtemp(resolve('.cache/log-test-'));
  const file = join(dir, 'app.log');
  const fakeKey = 'sk-proj-' + 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4';
  await writeFile(file, [
    '2026-12-14 INFO server started',
    '{"level":"warn","msg":"slow query 120ms"}',
    `2026-12-14 ERROR auth failed for ${fakeKey}`,
    '2026-12-14 DEBUG heartbeat ok',
  ].join('\n') + '\n', 'utf8');

  assert.equal(detectLevel('{"level":"error","msg":"boom"}'), 'error');
  assert.ok(!redactLine(`token=${fakeKey}`).includes(fakeKey));

  const all = await tailLogFile(file);
  assert.equal(all.counts.error, 1);
  assert.equal(all.counts.warn, 1);
  assert.equal(all.counts.info, 1);
  assert.ok(!JSON.stringify(all.entries).includes(fakeKey));

  const errs = await tailLogFile(file, { level: 'error' });
  assert.equal(errs.entries.length, 1);
  assert.ok(errs.entries[0].text.includes('REDACTED'));
});

test('host plugin serves /log-tailer-api/tail and /tail-log command', async () => {
  await mkdir('.cache', { recursive: true });
  const dir = await mkdtemp(resolve('.cache/log-host-'));
  const file = join(dir, 'run.log');
  await writeFile(file, 'INFO boot\nERROR disk full\n', 'utf8');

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

  const cmd = await cmds.get('tail-log').handler({ rawInput: `${file} 20 error` });
  assert.equal(cmd.kind, 'success');
  assert.ok(cmd.text.includes('disk full'));

  let status, body;
  await route.handler(
    { method: 'GET', url: `/log-tailer-api/tail?file=${encodeURIComponent(file)}&level=error` },
    { writeHead: (c) => { status = c; }, end: (v) => { body = JSON.parse(v); } },
  );
  assert.equal(status, 200);
  assert.equal(body.entries.length, 1);
});

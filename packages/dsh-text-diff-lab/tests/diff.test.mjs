import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { diffLines, formatUnifiedPatch } from '../src/diff-core.mjs';
import { apply } from '../src/index.mjs';

test('LCS line diff computes exact additions, deletions, whitespace-ignore & similarity', () => {
  const d = diffLines('a\nb\nc', 'a\nB\nc\nd');
  assert.equal(d.additions, 2);
  assert.equal(d.deletions, 1);
  assert.equal(d.equal, 2);
  assert.ok(formatUnifiedPatch(d).includes('+d'));

  const ws = diffLines('  foo   bar  ', 'foo bar', { ignoreWhitespace: true });
  assert.equal(ws.additions, 0);
  assert.equal(ws.deletions, 0);
  assert.equal(ws.similarityPct, 100);
});

test('host plugin compares local files via /text-diff-api/files and /text-diff command', async () => {
  await mkdir('.cache', { recursive: true });
  const dir = await mkdtemp(resolve('.cache/tdl-test-'));
  const f1 = join(dir, 'a.txt');
  const f2 = join(dir, 'b.txt');
  await writeFile(f1, 'one\ntwo\n', 'utf8');
  await writeFile(f2, 'one\ntwo-v2\nthree\n', 'utf8');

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

  const cmd = await cmds.get('text-diff').handler({ rawInput: `${f1} ${f2}` });
  assert.equal(cmd.kind, 'success');
  assert.ok(cmd.text.includes('+two-v2'));

  let status, body;
  const req = Readable.from([Buffer.from(JSON.stringify({ leftFile: f1, rightFile: f2 }))]);
  req.method = 'POST';
  req.url = '/text-diff-api/files';
  await route.handler(req, { writeHead: (c) => { status = c; }, end: (v) => { body = JSON.parse(v); } });
  assert.equal(status, 200);
  assert.equal(body.diff.additions, 2);
});

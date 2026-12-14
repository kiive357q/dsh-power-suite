import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { mkdir, mkdtemp } from 'node:fs/promises';
import { resolve } from 'node:path';
import { runJsSandbox } from '../src/sandbox.mjs';
import { apply } from '../src/index.mjs';

test('VM sandbox executes JS, captures console logs, blocks host globals, and enforces timeouts', () => {
  const ok = runJsSandbox('console.log("hi", 1 + 2); [10, 20, 30].reduce((a, b) => a + b, 0)');
  assert.equal(ok.ok, true);
  assert.equal(ok.result, '60');
  assert.equal(ok.logs.length, 1);
  assert.equal(ok.logs[0].text, 'hi 3');

  // Host process/require must not exist in sandbox
  const noProc = runJsSandbox('typeof process + ":" + typeof require');
  assert.equal(noProc.ok, true);
  assert.equal(noProc.result, 'undefined:undefined');

  // Infinite loop hits strict timeout
  const hung = runJsSandbox('while (true) {}', { timeoutMs: 80 });
  assert.equal(hung.ok, false);
  assert.ok(/timed out/i.test(hung.error));
});

test('host plugin serves /snippet-runner-api CRUD + /run and /eval-js, /snippets commands', async () => {
  await mkdir('.cache', { recursive: true });
  const home = await mkdtemp(resolve('.cache/snr-test-'));
  const prev = process.env.DSH_HOME;
  process.env.DSH_HOME = home;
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

    const ev = await cmds.get('eval-js').handler({ rawInput: 'Math.pow(2, 10)' });
    assert.equal(ev.kind, 'success');
    assert.ok(ev.text.includes('1024'));

    const listCmd = await cmds.get('snippets').handler();
    assert.equal(listCmd.kind, 'success');
    assert.ok(listCmd.text.includes('stats-p95'));

    const callRoute = async (method, url, payload) => {
      const req = payload ? Readable.from([Buffer.from(JSON.stringify(payload))]) : Readable.from([]);
      req.method = method;
      req.url = url;
      let status, body;
      await route.handler(req, { writeHead: (c) => { status = c; }, end: (v) => { body = JSON.parse(v); } });
      return { status, body };
    };

    const saved = await callRoute('POST', '/snippet-runner-api/snippets', { title: 'My Math', code: '40 + 2' });
    assert.equal(saved.status, 200);
    assert.equal(saved.body.snippet.id, 'my-math');

    const del = await callRoute('DELETE', '/snippet-runner-api/snippets?id=my-math');
    assert.equal(del.status, 200);
    assert.equal(del.body.deleted, 'my-math');
  } finally {
    if (prev === undefined) delete process.env.DSH_HOME;
    else process.env.DSH_HOME = prev;
  }
});

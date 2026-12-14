import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { mkdir, mkdtemp, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { exportAsHtml, exportAsJson, exportAsMarkdown, redactSecrets } from '../src/exporter.mjs';
import { apply } from '../src/index.mjs';

test('exporter redacts secrets and produces valid Markdown, HTML, and JSON outputs', () => {
  const fakeKey = 'sk-proj-' + 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4';
  const entries = [
    { event: { type: 'user/message', data: { content: `Check token ${fakeKey}` } } },
    { event: { type: 'tool/result', data: { output: 'ok tool' } } },
    { event: { type: 'assistant/message', data: { content: 'Done safely.' } } },
  ];

  const md = exportAsMarkdown(entries, { title: 'Audit Session', includeTools: true, redact: true });
  assert.ok(md.includes('title: "Audit Session"'));
  assert.ok(md.includes('REDACTED'));
  assert.equal(md.includes(fakeKey), false);
  assert.ok(md.includes('<details><summary>Tool Output</summary>'));

  const html = exportAsHtml(entries, { title: 'Audit <Session>', theme: 'light', redact: true });
  assert.ok(html.includes('Audit &lt;Session&gt;'));
  assert.equal(html.includes(fakeKey), false);

  const json = JSON.parse(exportAsJson(entries, { includeTools: false, redact: true }));
  assert.equal(json.count, 2);
  assert.ok(redactSecrets('Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.abc').includes('REDACTED'));
});

test('host plugin saves exported files atomically to $DSH_HOME and registers /export-dir', async () => {
  await mkdir('.cache', { recursive: true });
  const home = await mkdtemp(resolve('.cache/exp-test-'));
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

    const dirOut = await cmds.get('export-dir').handler();
    assert.equal(dirOut.kind, 'success');
    assert.ok(dirOut.text.includes('session-exporter'));

    let st, body;
    const req = Readable.from([Buffer.from(JSON.stringify({
      title: 'Demo Export',
      format: 'md',
      entries: [{ event: { type: 'user/message', data: { content: 'Hello DSH' } } }],
    }))]);
    req.method = 'POST';
    req.url = '/session-exporter-api/save';
    await route.handler(req, { writeHead: (c) => { st = c; }, end: (v) => { body = JSON.parse(v); } });
    assert.equal(st, 200);
    const saved = await readFile(body.path, 'utf8');
    assert.ok(saved.includes('Hello DSH'));
  } finally {
    if (prev === undefined) delete process.env.DSH_HOME;
    else process.env.DSH_HOME = prev;
  }
});

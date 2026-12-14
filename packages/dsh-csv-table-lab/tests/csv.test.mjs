import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { csvToJsonObjects, csvToMarkdown, parseCsv, profileColumns } from '../src/csv-core.mjs';
import { apply } from '../src/index.mjs';

test('RFC 4180 CSV parser handles quotes/commas, profiles numeric columns, and exports Markdown & JSON', () => {
  const sample = 'name,score,note\n"Alice, Jr.",90,"ok ""yes"""\nBob,80,fine\n';
  const parsed = parseCsv(sample);
  assert.deepEqual(parsed.headers, ['name', 'score', 'note']);
  assert.equal(parsed.rows[0][0], 'Alice, Jr.');
  assert.equal(parsed.rows[0][2], 'ok "yes"');

  const prof = profileColumns(parsed);
  assert.equal(prof[1].type, 'number');
  assert.equal(prof[1].mean, 85);
  assert.equal(prof[1].sum, 170);

  const md = csvToMarkdown(parsed);
  assert.ok(md.includes('| Alice, Jr. | 90 |'));

  const objs = csvToJsonObjects(parsed);
  assert.equal(objs[0].score, 90);
});

test('host plugin serves /csv-lab-api/read and /csv-md, /csv-stats commands', async () => {
  await mkdir('.cache', { recursive: true });
  const dir = await mkdtemp(resolve('.cache/csv-test-'));
  const file = join(dir, 'metrics.csv');
  await writeFile(file, 'tier,ms\nL0,20\nL1,60\n', 'utf8');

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

  const mdCmd = await cmds.get('csv-md').handler({ rawInput: file });
  assert.equal(mdCmd.kind, 'success');
  assert.ok(mdCmd.text.includes('| L0 | 20 |'));

  const stCmd = await cmds.get('csv-stats').handler({ rawInput: file });
  assert.equal(stCmd.kind, 'success');
  assert.ok(stCmd.text.includes('mean=40'));

  let status, body;
  await route.handler(
    { method: 'GET', url: `/csv-lab-api/read?file=${encodeURIComponent(file)}` },
    { writeHead: (c) => { status = c; }, end: (v) => { body = JSON.parse(v); } },
  );
  assert.equal(status, 200);
  assert.equal(body.rowCount, 2);
});

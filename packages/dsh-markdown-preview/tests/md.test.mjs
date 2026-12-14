import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { buildStandaloneHtml, computeDocStats, extractToc, renderMarkdownHtml } from '../src/md-core.mjs';
import { apply } from '../src/index.mjs';

test('Markdown renderer escapes raw HTML/XSS, renders GFM tables, and extracts TOC & stats', () => {
  const md = [
    '# Title',
    '## Sub Section',
    'Safe **bold** and <script>alert(1)</script> and [bad](javascript:alert(1)) and [ok](https://example.com).',
    '',
    '| A | B |',
    '| --- | --- |',
    '| 1 | 2 |',
  ].join('\n');

  const html = renderMarkdownHtml(md);
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(!html.includes('href="javascript:'));
  assert.ok(html.includes('href="https://example.com"'));
  assert.ok(html.includes('<table>'));

  const toc = extractToc(md);
  assert.equal(toc.length, 2);
  assert.equal(toc[1].level, 2);

  const stats = computeDocStats(md + '\n中文统计测试');
  assert.equal(stats.cjk, 6);
  assert.ok(buildStandaloneHtml(md, { theme: 'dark' }).includes('<!doctype html>'));
});

test('host plugin serves /md-preview-api/read and /md-toc, /md-stats commands', async () => {
  await mkdir('.cache', { recursive: true });
  const dir = await mkdtemp(resolve('.cache/md-test-'));
  const file = join(dir, 'doc.md');
  await writeFile(file, '# Intro\n## Setup\nHello world 测试\n', 'utf8');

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

  const tocCmd = await cmds.get('md-toc').handler({ rawInput: file });
  assert.equal(tocCmd.kind, 'success');
  assert.ok(tocCmd.text.includes('Setup'));

  const stCmd = await cmds.get('md-stats').handler({ rawInput: file });
  assert.equal(stCmd.kind, 'success');
  assert.ok(stCmd.text.includes('2 headings'));

  let status, body;
  await route.handler(
    { method: 'GET', url: `/md-preview-api/read?file=${encodeURIComponent(file)}` },
    { writeHead: (c) => { status = c; }, end: (v) => { body = JSON.parse(v); } },
  );
  assert.equal(status, 200);
  assert.equal(body.toc.length, 2);
});

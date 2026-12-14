import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { aggregateCommitStats, collectRepoStats, runGit } from '../src/stats-core.mjs';
import { apply } from '../src/index.mjs';

test('aggregateCommitStats computes active days, peak count, and top contributors accurately', () => {
  const now = new Date('2026-12-14T12:00:00Z');
  const s = aggregateCommitStats([
    { date: '2026-12-14', author: 'Alice' },
    { date: '2026-12-14', author: 'Alice' },
    { date: '2026-12-13', author: 'Bob' },
  ], 14, now);
  assert.equal(s.totalCommits, 3);
  assert.equal(s.activeDays, 2);
  assert.equal(s.maxDayCount, 2);
  assert.equal(s.cells.length, 14);
  assert.equal(s.topAuthors[0].author, 'Alice');
});

test('real temporary Git repo E2E heatmap API and /git-stats command', async () => {
  await mkdir('.cache', { recursive: true });
  const repo = await mkdtemp(resolve('.cache/gsh-test-'));
  await runGit(repo, ['init', '-b', 'main']);
  await runGit(repo, ['config', 'user.email', 'dev@example.com']);
  await runGit(repo, ['config', 'user.name', 'Dev']);
  await writeFile(join(repo, 'a.txt'), '1\n', 'utf8');
  await runGit(repo, ['add', '.']);
  await runGit(repo, ['commit', '-m', 'init']);

  const stats = await collectRepoStats(repo, 30);
  assert.equal(stats.totalCommits, 1);
  assert.equal(stats.topAuthors[0].author, 'Dev');

  const prev = process.env.DSH_GIT_STATS_CWD;
  process.env.DSH_GIT_STATS_CWD = repo;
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

    const cmd = await cmds.get('git-stats').handler({ rawInput: '30' });
    assert.equal(cmd.kind, 'success');
    assert.ok(cmd.text.includes('1 commit(s)'));

    let status, body;
    await route.handler(
      { method: 'GET', url: `/git-stats-api/stats?cwd=${encodeURIComponent(repo)}&days=30` },
      { writeHead: (c) => { status = c; }, end: (v) => { body = JSON.parse(v); } },
    );
    assert.equal(status, 200);
    assert.equal(body.totalCommits, 1);
  } finally {
    if (prev === undefined) delete process.env.DSH_GIT_STATS_CWD;
    else process.env.DSH_GIT_STATS_CWD = prev;
  }
});

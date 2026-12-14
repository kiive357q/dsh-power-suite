import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { bumpSemver, parseConventionalCommit, renderChangelogMarkdown } from '../src/changelog-core.mjs';
import { generateRepoChangelog, runGit } from '../src/git-commits.mjs';
import { apply } from '../src/index.mjs';

test('Conventional Commits parser, Semver bumper, and Markdown renderer handle scopes and breaking changes', () => {
  const c1 = parseConventionalCommit({ hash: '111aaaa', subject: 'feat(api)!: switch auth header format' });
  const c2 = parseConventionalCommit({ hash: '222bbbb', subject: 'fix(parser): handle empty buffer' });
  const c3 = parseConventionalCommit({ hash: '333cccc', subject: 'chore: update lockfile' });

  assert.equal(c1.breaking, true);
  assert.equal(c1.scope, 'api');
  assert.equal(bumpSemver('v1.2.3', [c1, c2]).next, 'v2.0.0');
  assert.equal(bumpSemver('v0.2.3', [c1, c2]).next, 'v0.3.0');
  assert.equal(bumpSemver('v1.2.3', [c2]).next, 'v1.2.4');

  const md = renderChangelogMarkdown({ version: 'v2.0.0', date: '2026-12-14', commits: [c1, c2, c3], includeChore: false });
  assert.ok(md.includes('### Breaking Changes'));
  assert.ok(md.includes('### Features'));
  assert.ok(md.includes('### Bug Fixes'));
  assert.ok(!md.includes('update lockfile'));
});

test('real temporary Git repo E2E changelog generation, /changelog & /next-version commands', async () => {
  await mkdir('.cache', { recursive: true });
  const repo = await mkdtemp(resolve('.cache/clg-test-'));
  await runGit(repo, ['init', '-b', 'main']);
  await runGit(repo, ['config', 'user.email', 'test@example.com']);
  await runGit(repo, ['config', 'user.name', 'Test User']);
  await writeFile(join(repo, 'a.txt'), 'init\n', 'utf8');
  await runGit(repo, ['add', '.']);
  await runGit(repo, ['commit', '-m', 'feat: initial commit']);
  await runGit(repo, ['tag', 'v1.0.0']);

  await writeFile(join(repo, 'b.txt'), 'feature\n', 'utf8');
  await runGit(repo, ['add', '.']);
  await runGit(repo, ['commit', '-m', 'feat(cli): add export flag']);

  await writeFile(join(repo, 'c.txt'), 'fix\n', 'utf8');
  await runGit(repo, ['add', '.']);
  await runGit(repo, ['commit', '-m', 'fix(core): prevent crash on empty input']);

  const gen = await generateRepoChangelog(repo);
  assert.equal(gen.ok, true);
  assert.equal(gen.since, 'v1.0.0');
  assert.equal(gen.semver.next, 'v1.1.0');
  assert.equal(gen.commitCount, 2);

  const prev = process.env.DSH_CHANGELOG_CWD;
  process.env.DSH_CHANGELOG_CWD = repo;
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

    const nv = await cmds.get('next-version').handler();
    assert.equal(nv.kind, 'success');
    assert.ok(nv.text.includes('v1.1.0'));

    const cl = await cmds.get('changelog').handler({ rawInput: '' });
    assert.equal(cl.kind, 'success');
    assert.ok(cl.text.includes('add export flag'));

    let status, body;
    const req = Readable.from([Buffer.from(JSON.stringify({ text: 'fix: tiny bug\nfeat: new button', currentVersion: 'v0.4.0' }))]);
    req.method = 'POST';
    req.url = '/changelog-api/preview';
    await route.handler(req, { writeHead: (c) => { status = c; }, end: (v) => { body = JSON.parse(v); } });
    assert.equal(status, 200);
    assert.equal(body.semver.next, 'v0.5.0');
  } finally {
    if (prev === undefined) delete process.env.DSH_CHANGELOG_CWD;
    else process.env.DSH_CHANGELOG_CWD = prev;
  }
});

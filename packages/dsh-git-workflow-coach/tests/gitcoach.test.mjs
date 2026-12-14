import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBranchName, lintConventionalCommit } from '../src/gitcoach-core.mjs';
import { apply } from '../src/index.mjs';

test('buildBranchName & lintConventionalCommit validate branch slugs and commit rules', () => {
  const b = buildBranchName({ type: 'fix', ticket: 'api-42', title: 'Handle 429 Retry-After Header!' });
  assert.equal(b.branch, 'fix/API-42-handle-429-retry-after-header');

  const ok = lintConventionalCommit('feat(auth)!: enforce PKCE S256');
  assert.equal(ok.valid, true);
  assert.equal(ok.parsed.breaking, true);

  const bad = lintConventionalCommit('Added stuff.');
  assert.equal(bad.valid, false);
});

test('host plugin serves /branch-name and /commit-lint slash commands', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const r1 = await cmds.get('branch-name').handler({ rawInput: 'feat Add OAuth Flow' });
  assert.equal(r1.kind, 'success');
  assert.match(r1.text, /feat\/add-oauth-flow/);

  const r2 = await cmds.get('commit-lint').handler({ rawInput: 'fix(db): close leaked cursor' });
  assert.equal(r2.kind, 'success');
  assert.match(r2.text, /VALID/);
});

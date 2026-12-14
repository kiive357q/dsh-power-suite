import test from 'node:test';
import assert from 'node:assert/strict';
import { composeGitignore, testGitignorePath } from '../src/gi-core.mjs';
import { apply } from '../src/index.mjs';

test('composeGitignore deduplicates rules and testGitignorePath handles dir-only, globstar & negation', () => {
  const rules = composeGitignore(['node', 'python', 'ide']);
  assert.equal((rules.match(/^\.env$/gm) || []).length, 1);

  const r1 = testGitignorePath(rules, 'packages/app/node_modules/pkg/index.js');
  assert.equal(r1.ignored, true);
  assert.equal(r1.matchedRule, 'node_modules/');

  const r2 = testGitignorePath(rules, '.vscode/settings.json');
  assert.equal(r2.ignored, true);

  const r3 = testGitignorePath(rules, '.vscode/extensions.json');
  assert.equal(r3.ignored, false);
  assert.equal(r3.matchedRule, '!.vscode/extensions.json');

  const r4 = testGitignorePath('**/*.log\n!keep.log\n', 'nested/app.log');
  assert.equal(r4.ignored, true);
});

test('host plugin serves /gi-compose and /gi-test slash commands', async () => {
  const cmds = new Map();
  const ctx = {
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  };
  await apply(ctx);

  const c1 = await cmds.get('gi-compose').handler({ rawInput: 'rust,ai-ml' });
  assert.equal(c1.kind, 'success');
  assert.match(c1.text, /target\//);
  assert.match(c1.text, /\.safetensors/);

  const c2 = await cmds.get('gi-test').handler({ rawInput: '*.gguf models/qwen.gguf' });
  assert.equal(c2.kind, 'success');
  assert.match(c2.text, /IGNORED/);
});

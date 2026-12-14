import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  parseJustfileRecipes,
  parseMakefileTargets,
  parsePackageJsonScripts,
  parsePyprojectTasks,
} from '../src/tasks-core.mjs';
import { apply, discoverWorkspaceTasks } from '../src/index.mjs';

test('task parsers extract scripts/targets from package.json, Makefile, justfile & pyproject.toml', () => {
  const npm = parsePackageJsonScripts(JSON.stringify({ scripts: { build: 'esbuild', test: 'node --test' } }));
  assert.equal(npm.length, 2);
  assert.equal(npm[0].run, 'npm run build');

  const mk = parseMakefileTargets('.PHONY: all\nall: build test ## Run full pipeline\nbuild:\n\techo ok\n');
  assert.equal(mk.length, 2);
  assert.deepEqual(mk[0].deps, ['build', 'test']);
  assert.equal(mk[0].detail, 'Run full pipeline');

  const just = parseJustfileRecipes('# Lint codebase\nlint:\n  ruff check .\n');
  assert.equal(just.length, 1);
  assert.equal(just[0].detail, 'Lint codebase');

  const py = parsePyprojectTasks('[tool.poe.tasks]\ndev = "uvicorn app:app"\n');
  assert.equal(py.length, 1);
  assert.equal(py[0].run, 'poe dev');
});

test('discoverWorkspaceTasks & /tasks slash command scan temporary workspace cleanly', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-tasks-'));
  try {
    await writeFile(join(dir, 'package.json'), JSON.stringify({ scripts: { verify: 'node test.mjs' } }));
    await writeFile(join(dir, 'Makefile'), 'deploy: build ## Push release\n\techo go\n');
    const found = await discoverWorkspaceTasks(dir);
    assert.equal(found.count, 2);

    const cmds = new Map();
    await apply({
      effect: (fn) => fn(),
      webServer: { register: () => () => {} },
      inject: (_deps, cb) => cb({
        effect: (fn) => fn(),
        commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
      }),
    });
    const out = await cmds.get('tasks').handler({ rawInput: dir });
    assert.equal(out.kind, 'success');
    assert.match(out.text, /npm run verify/);
    assert.match(out.text, /make deploy/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

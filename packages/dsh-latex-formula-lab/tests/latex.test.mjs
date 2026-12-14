import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lintLatexMath } from '../src/latex-core.mjs';
import { apply } from '../src/index.mjs';

test('lintLatexMath detects unclosed braces, mismatched environments, \\left/\\right & $ currency collisions', () => {
  const bad = '\\begin{align}\n\\left( x + 1 = \\frac{1}{2\n\\end{matrix}\nCost jumped from $10 to $25 today.';
  const r = lintLatexMath(bad);
  const rules = new Set(r.issues.map((x) => x.rule));
  assert.ok(rules.has('LATEX_MISMATCHED_ENV'));
  assert.ok(rules.has('LATEX_LEFT_RIGHT'));
  assert.ok(rules.has('LATEX_UNCLOSED_BRACE'));
  assert.ok(rules.has('MD_CURRENCY_COLLISION'));

  const ok = lintLatexMath('\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}');
  assert.equal(ok.valid, true);
  assert.equal(ok.issueCount, 0);
});

test('host plugin serves /latex-lint slash command', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const dir = await mkdtemp(join(tmpdir(), 'dsh-ltx-'));
  try {
    const f = join(dir, 'eq.tex');
    await writeFile(f, 'E = mc^{2}\n');
    const out = await cmds.get('latex-lint').handler({ rawInput: f });
    assert.equal(out.kind, 'success');
    assert.match(out.text, /PASSED/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

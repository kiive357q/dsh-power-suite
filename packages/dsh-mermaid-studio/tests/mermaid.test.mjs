import test from 'node:test';
import assert from 'node:assert/strict';
import { DIAGRAM_TEMPLATES, lintMermaid, renderOfflineSvg } from '../src/mermaid-core.mjs';
import { apply } from '../src/index.mjs';

test('mermaid linter detects bad headers, unbalanced subgraphs, unquoted parens, and renders offline SVGs', () => {
  for (const tpl of DIAGRAM_TEMPLATES) {
    assert.equal(lintMermaid(tpl.code).ok, true, `Template ${tpl.id} should pass lint`);
  }
  const badHdr = lintMermaid('gantt\n  title Unsupported');
  assert.equal(badHdr.ok, false);

  const warnParens = lintMermaid('flowchart LR\n  A[Node (Extra)] --> B[Done]');
  assert.equal(warnParens.ok, true);
  assert.equal(warnParens.warnings.length, 1);

  const unbal = lintMermaid('flowchart TD\n  subgraph G\n    A --> B');
  assert.equal(unbal.ok, false);

  const flowSvg = renderOfflineSvg(DIAGRAM_TEMPLATES[0].code);
  assert.ok(flowSvg.svg.includes('<svg') && flowSvg.svg.includes('User Query'));

  const seqSvg = renderOfflineSvg(DIAGRAM_TEMPLATES[2].code);
  assert.ok(seqSvg.svg.includes('<svg') && seqSvg.svg.includes('AuthServer'));
});

test('host plugin registers /mermaid-check slash command', async () => {
  const cmds = new Map();
  const ctx = {
    webServer: { register: () => () => {} },
    effect: (fn) => fn(),
    inject: (_deps, fn) => fn({
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
      effect: (f) => f(),
    }),
  };
  await apply(ctx);
  const okRes = await cmds.get('mermaid-check').handler({ rawInput: 'flowchart LR\nA --> B' });
  assert.equal(okRes.kind, 'success');
  const badRes = await cmds.get('mermaid-check').handler({ rawInput: 'invalidHeader\nA --> B' });
  assert.equal(badRes.kind, 'error');
});

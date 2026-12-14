import test from 'node:test';
import assert from 'node:assert/strict';
import { displayWidth, renderBox, renderBoxTable, renderFlow, renderPathTree } from '../src/ascii-core.mjs';
import { apply } from '../src/index.mjs';

test('CJK-aware box, flow, tree & box-table render aligned Unicode/ASCII art', () => {
  assert.equal(displayWidth('AB中文'), 6);

  const box = renderBox('你好\nABCD', { style: 'rounded', title: 'Hi' });
  const lines = box.split('\n');
  assert.equal(displayWidth(lines[0]), displayWidth(lines[1]));
  assert.equal(displayWidth(lines[1]), displayWidth(lines[2]));
  assert.equal(displayWidth(lines[2]), displayWidth(lines[3]));

  const flow = renderFlow('A -> B -> C', { style: 'single', direction: 'horizontal' });
  assert.match(flow, /──▶/);

  const tree = renderPathTree('src/a.js\nsrc/b.js\nREADME.md');
  assert.match(tree, /├── src\//);
  assert.match(tree, /└── README\.md/);

  const tbl = renderBoxTable('Name | Score\nAlice | 98\nBob | 100');
  assert.match(tbl, /┼/);
});

test('host plugin serves /ascii-box and /ascii-flow slash commands', async () => {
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

  const b = await cmds.get('ascii-box').handler({ rawInput: 'Deploy Ready' });
  assert.equal(b.kind, 'success');
  assert.match(b.text, /╭/);

  const f = await cmds.get('ascii-flow').handler({ rawInput: 'In -> Parse -> Out' });
  assert.equal(f.kind, 'success');
  assert.match(f.text, /Parse/);
});

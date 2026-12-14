import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { formatMarkdownTable, parseMarkdownTable, sortTableRows, tableToJson, tableToLatexBooktabs } from '../src/mdtbl-core.mjs';
import { apply } from '../src/index.mjs';

test('GFM table parser aligns CJK cells, sorts numerically & exports LaTeX booktabs and JSON', () => {
  const md = '| Item | Score (%) |\n| :--- | ---: |\n| A_1 | 70 |\n| 中文 | 95 |';
  const tbl = parseMarkdownTable(md);
  assert.deepEqual(tbl.aligns, ['left', 'right']);

  const sorted = sortTableRows(tbl, 1, false);
  assert.equal(sorted.rows[0][0], '中文');

  const fmt = formatMarkdownTable(sorted);
  assert.match(fmt, /\| 中文/);

  const latex = tableToLatexBooktabs(sorted);
  assert.match(latex, /\\begin\{tabular\}\{lr\}/);
  assert.match(latex, /A\\_1/);
  assert.match(latex, /Score \(\\%\)/);

  const json = JSON.parse(tableToJson(sorted));
  assert.equal(json.length, 2);
});

test('host plugin serves /md-table-fmt and /md-table-latex slash commands', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const dir = await mkdtemp(join(tmpdir(), 'dsh-mdtbl-'));
  try {
    const f = join(dir, 't.md');
    await writeFile(f, '| K | V |\n| --- | ---: |\n| x | 10 |\n');
    const c1 = await cmds.get('md-table-fmt').handler({ rawInput: f });
    assert.equal(c1.kind, 'success');
    assert.match(c1.text, /\| K/);

    const c2 = await cmds.get('md-table-latex').handler({ rawInput: f });
    assert.equal(c2.kind, 'success');
    assert.match(c2.text, /\\toprule/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

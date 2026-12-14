import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { formatXml, parseXmlTree } from '../src/xml-core.mjs';
import { apply } from '../src/index.mjs';

test('parseXmlTree validates well-formedness, handles HTML void tags, catches mismatches & formats cleanly', () => {
  const ok = formatXml('<root id="1"><item>alpha</item><empty/></root>', { indent: 2 });
  assert.equal(ok.valid, true);
  assert.equal(ok.nodeCount, 3);
  assert.equal(ok.maxDepth, 2);
  assert.match(ok.formatted, /  <item>alpha<\/item>/);
  assert.match(ok.formatted, /  <empty \/>/);

  const bad = parseXmlTree('<a><b>text</a>');
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.some((e) => e.includes('Mismatched')));

  const html = parseXmlTree('<div><img src="a.png"><br><p>Hi</p></div>', { htmlMode: true });
  assert.equal(html.valid, true);
  assert.equal(html.nodeCount, 4);
});

test('host plugin serves /xml-fmt and /xml-stats slash commands', async () => {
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

  const dir = await mkdtemp(join(tmpdir(), 'dsh-xml-'));
  try {
    const file = join(dir, 'sample.xml');
    await writeFile(file, '<cfg><port>4000</port></cfg>', 'utf8');
    const fmt = await cmds.get('xml-fmt').handler({ rawInput: file });
    assert.equal(fmt.kind, 'success');
    assert.match(fmt.text, /<port>4000<\/port>/);

    const st = await cmds.get('xml-stats').handler({ rawInput: file });
    assert.equal(st.kind, 'success');
    assert.match(st.text, /Nodes: 2/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

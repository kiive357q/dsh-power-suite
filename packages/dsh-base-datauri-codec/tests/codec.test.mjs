import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeDataUri, escapeHtmlEntities, inspectDataUri, toHexDump, unescapeHtmlEntities } from '../src/codec-core.mjs';
import { apply } from '../src/index.mjs';

test('hex dump, HTML entity codec & Data-URI round-trip work accurately', () => {
  const hd = toHexDump('AB');
  assert.equal(hd.byteLength, 2);
  assert.match(hd.dump, /^00000000: 41 42 .*\|AB\|$/);

  const esc = escapeHtmlEntities('<a href="x">&</a>');
  assert.equal(esc, '&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;');
  assert.equal(unescapeHtmlEntities(`${esc}&#x41;`), '<a href="x">&</a>A');

  const uri = encodeDataUri('{"ok":1}', 'application/json', true);
  const dec = inspectDataUri(uri);
  assert.equal(dec.mime, 'application/json');
  assert.equal(dec.decodedText, '{"ok":1}');
});

test('host plugin serves /hexdump and /html-esc slash commands', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const r1 = await cmds.get('hexdump').handler({ rawInput: 'Hi' });
  assert.equal(r1.kind, 'success');
  assert.match(r1.text, /48 69/);

  const r2 = await cmds.get('html-esc').handler({ rawInput: '<b>&</b>' });
  assert.equal(r2.kind, 'success');
  assert.match(r2.text, /&lt;b&gt;&amp;&lt;\/b&gt;/);
});

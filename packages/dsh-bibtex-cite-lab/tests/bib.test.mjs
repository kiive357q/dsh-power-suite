import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { formatCitation, lintBibtex, parseBibtex } from '../src/bib-core.mjs';
import { apply } from '../src/index.mjs';

test('BibTeX parser handles nested braces, flags duplicates/missing fields, and formats APA/IEEE/GBT', () => {
  const sample = `
@article{smith2025,
  author = {Smith, Jane and Doe, John},
  title = {{Deep} Learning in {2025}},
  journal = {Nature AI},
  year = {2025},
  doi = {10.1000/test}
}
@article{smith2025,
  title = {Missing Author Entry}
}
`;
  const entries = parseBibtex(sample);
  assert.equal(entries.length, 2);
  assert.equal(entries[0].fields.title, 'Deep Learning in 2025');

  const lint = lintBibtex(entries);
  assert.deepEqual(lint.duplicateKeys, ['smith2025']);
  assert.ok(lint.warnings.some((w) => w.includes('missing required field "author"')));

  assert.ok(formatCitation(entries[0], 'apa').includes('(2025)'));
  assert.ok(formatCitation(entries[0], 'ieee', 1).startsWith('[1]'));
  assert.ok(formatCitation(entries[0], 'gbt', 1).includes('[J]'));
});

test('host plugin serves /bib-lab-api/read and /bib-check, /bib-cite commands', async () => {
  await mkdir('.cache', { recursive: true });
  const dir = await mkdtemp(resolve('.cache/bib-test-'));
  const file = join(dir, 'refs.bib');
  await writeFile(file, '@article{k1, author={Li, Wei}, title={Fast Local AI}, journal={SysML}, year={2026}, doi={10.1/a}}\n', 'utf8');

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

  const chk = await cmds.get('bib-check').handler({ rawInput: file });
  assert.equal(chk.kind, 'success');
  assert.ok(chk.text.includes('1 entry(s)'));

  const cite = await cmds.get('bib-cite').handler({ rawInput: `${file} ieee` });
  assert.equal(cite.kind, 'success');
  assert.ok(cite.text.includes('Fast Local AI'));

  let status, body;
  await route.handler(
    { method: 'GET', url: `/bib-lab-api/read?file=${encodeURIComponent(file)}` },
    { writeHead: (c) => { status = c; }, end: (v) => { body = JSON.parse(v); } },
  );
  assert.equal(status, 200);
  assert.equal(body.entries.length, 1);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chunkDocument } from '../src/rag-core.mjs';
import { apply } from '../src/index.mjs';

test('chunkDocument splits fixed, sentence & markdown headings cleanly with overlap metrics', () => {
  const md = '# Intro\nFirst section text.\n\n## Details\nSecond section has multiple sentences. Here is another one.';
  const r = chunkDocument(md, { strategy: 'markdown', chunkSize: 60, overlap: 10 });
  assert.ok(r.chunkCount >= 2);
  assert.ok(r.maxChars <= 80);

  const fx = chunkDocument('A'.repeat(200), { strategy: 'fixed', chunkSize: 100, overlap: 20 });
  assert.equal(fx.chunkCount, 3);
});

test('host plugin serves /rag-chunks slash command', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const dir = await mkdtemp(join(tmpdir(), 'dsh-rag-'));
  try {
    const f = join(dir, 'doc.md');
    await writeFile(f, '# A\nHello world.\n## B\nSecond block.\n');
    const out = await cmds.get('rag-chunks').handler({ rawInput: `${f} 40 5` });
    assert.equal(out.kind, 'success');
    assert.match(out.text, /RAG Chunks/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

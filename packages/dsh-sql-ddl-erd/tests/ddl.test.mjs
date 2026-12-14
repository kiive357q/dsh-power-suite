import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ddlToMermaidErd, ddlToTypeScript, parseSqlDdl } from '../src/ddl-core.mjs';
import { apply } from '../src/index.mjs';

test('parseSqlDdl handles DECIMAL(10,2), inline & table-level FK, Mermaid ERD & TypeScript DTOs', () => {
  const sql = `
    CREATE TABLE users (id INT PRIMARY KEY, email VARCHAR(120) NOT NULL UNIQUE);
    CREATE TABLE items (
      id INT PRIMARY KEY,
      owner_id INT NOT NULL,
      price DECIMAL(10, 2),
      FOREIGN KEY (owner_id) REFERENCES users(id)
    );
  `;
  const p = parseSqlDdl(sql);
  assert.equal(p.tables.length, 2);
  assert.equal(p.relations.length, 1);
  assert.equal(p.relations[0].toTable, 'users');

  const erd = ddlToMermaidErd(p);
  assert.match(erd, /users \|\|--o\{ items : "owner_id"/);

  const ts = ddlToTypeScript(p);
  assert.match(ts, /export interface ItemsRow/);
  assert.match(ts, /price: number \| null;/);
});

test('host plugin serves /ddl-erd slash command', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const dir = await mkdtemp(join(tmpdir(), 'dsh-ddl-'));
  try {
    const f = join(dir, 'schema.sql');
    await writeFile(f, 'CREATE TABLE notes (id INT PRIMARY KEY, body TEXT NOT NULL);\n');
    const out = await cmds.get('ddl-erd').handler({ rawInput: f });
    assert.equal(out.kind, 'success');
    assert.match(out.text, /erDiagram/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

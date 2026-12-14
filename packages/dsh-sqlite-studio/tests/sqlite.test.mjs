import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { inspectSchema, rowsToMarkdown, runReadOnlyQuery, validateDbPath, validateReadOnlySql } from '../src/sqlite-core.mjs';
import { apply } from '../src/index.mjs';

test('read-only SQL validator blocks mutations and multi-statement queries while allowing safe SELECT/PRAGMA', () => {
  assert.equal(validateReadOnlySql('SELECT * FROM users LIMIT 5;'), 'SELECT * FROM users LIMIT 5');
  assert.equal(validateReadOnlySql("SELECT 'DROP TABLE x' AS literal"), "SELECT 'DROP TABLE x' AS literal");
  assert.throws(() => validateReadOnlySql('DELETE FROM users'));
  assert.throws(() => validateReadOnlySql('SELECT 1; DROP TABLE users'));
  assert.throws(() => validateReadOnlySql('UPDATE users SET admin=1'));
  assert.throws(() => validateDbPath('/tmp/not-a-db.txt'));
});

test('real temporary SQLite database schema inspection, read-only query, Markdown table, and slash commands', async () => {
  await mkdir('.cache', { recursive: true });
  const dir = await mkdtemp(resolve('.cache/sqlite-test-'));
  const dbPath = join(dir, 'sample.db');
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(dbPath);
  db.exec('CREATE TABLE items (id INTEGER PRIMARY KEY, name TEXT NOT NULL, score REAL);');
  db.exec("INSERT INTO items (name, score) VALUES ('alpha', 9.5), ('beta', 8.2);");
  db.close();

  const schema = await inspectSchema(dbPath);
  assert.equal(schema.tableCount, 1);
  assert.equal(schema.tables[0].name, 'items');
  assert.equal(schema.tables[0].rowCount, 2);

  const q = await runReadOnlyQuery(dbPath, 'SELECT id, name, score FROM items ORDER BY id');
  assert.equal(q.totalReturned, 2);
  assert.deepEqual(q.columns, ['id', 'name', 'score']);
  const md = rowsToMarkdown(q.columns, q.rows);
  assert.ok(md.includes('| alpha |'));

  const cmds = new Map();
  let route;
  const ctx = {
    webServer: { register: (r) => { route = r; return () => {}; } },
    effect: (fn) => fn(),
    inject: (_deps, fn) => fn({
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
      effect: (f) => f(),
    }),
  };
  await apply(ctx);

  const sc = await cmds.get('sqlite-schema').handler({ rawInput: dbPath });
  assert.equal(sc.kind, 'success');
  assert.ok(sc.text.includes('items (table, 2 rows)'));

  const sqlCmd = await cmds.get('sql').handler({ rawInput: `${dbPath} :: SELECT name FROM items WHERE score > 9` });
  assert.equal(sqlCmd.kind, 'success');
  assert.ok(sqlCmd.text.includes('alpha'));

  let status, body;
  await route.handler(
    { method: 'GET', url: `/sqlite-studio-api/schema?db=${encodeURIComponent(dbPath)}` },
    { writeHead: (c) => { status = c; }, end: (v) => { body = JSON.parse(v); } },
  );
  assert.equal(status, 200);
  assert.equal(body.tableCount, 1);
});

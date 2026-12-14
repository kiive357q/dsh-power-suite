import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { formatMockOutput, generateMockRows, rowsToCsv, rowsToSql } from '../src/mock-core.mjs';
import { apply } from '../src/index.mjs';

test('seeded generator is deterministic across presets and formats JSON/CSV/SQL cleanly', () => {
  const a = generateMockRows({ preset: 'users', count: 4, seed: 1337 });
  const b = generateMockRows({ preset: 'users', count: 4, seed: 1337 });
  assert.deepEqual(a, b);
  assert.equal(a.rows.length, 4);
  assert.match(a.rows[0].id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);

  const csv = rowsToCsv([{ a: 'hello, "world"', b: 42 }]);
  assert.equal(csv, 'a,b\n"hello, ""world""",42');

  const sql = rowsToSql([{ name: "O'Brien", ok: true, n: 7 }], 'users');
  assert.equal(sql, "INSERT INTO users (name, ok, n) VALUES ('O''Brien', TRUE, 7);");

  const ordersSql = formatMockOutput({ preset: 'orders', count: 3, seed: 99, format: 'sql' });
  assert.equal(ordersSql.output.split('\n').length, 3);
  assert.match(ordersSql.output, /^INSERT INTO orders /);
});

test('host plugin serves /mock-data-api/generate and /mock-json, /mock-csv, /mock-sql', async () => {
  let route;
  const cmds = new Map();
  const ctx = {
    effect: (fn) => fn(),
    webServer: { register: (r) => { route = r; return () => {}; } },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  };
  await apply(ctx);

  const r1 = await cmds.get('mock-json').handler({ rawInput: 'events 3 7' });
  assert.equal(r1.kind, 'success');
  assert.match(r1.text, /3 events row\(s\)/);

  const r2 = await cmds.get('mock-csv').handler({ rawInput: 'products 2 9' });
  assert.equal(r2.kind, 'success');
  assert.match(r2.text, /sku,title,category/);

  let status, body;
  const req = Readable.from([Buffer.from(JSON.stringify({ preset: 'users', count: 2, seed: 5, format: 'sql' }))]);
  req.method = 'POST';
  req.url = '/mock-data-api/generate';
  await route.handler(req, { writeHead: (c) => { status = c; }, end: (v) => { body = JSON.parse(v); } });
  assert.equal(status, 200);
  assert.equal(body.ok, true);
  assert.equal(body.count, 2);
});

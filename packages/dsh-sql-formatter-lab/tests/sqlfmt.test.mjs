import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { formatSql, lintSql, minifySql } from '../src/sql-core.mjs';
import { apply } from '../src/index.mjs';

test('SQL formatter preserves string literals and linter catches missing WHERE & destructive DDL', () => {
  const fmt = formatSql("select id, 'from where' as txt from users where active = 1");
  assert.ok(fmt.includes("SELECT id, 'from where' AS txt\nFROM users\nWHERE active = 1"));
  assert.equal(minifySql('SELECT 1 -- comment\nFROM dual'), 'SELECT 1 FROM dual');

  const bad = lintSql('DELETE FROM users; SELECT * FROM logs WHERE msg LIKE \'%err%\';');
  assert.equal(bad.highRiskCount, 1);
  assert.equal(bad.safeForReadOnly, false);
  assert.ok(bad.findings.some((f) => f.rule === 'delete_without_where'));
  assert.ok(bad.findings.some((f) => f.rule === 'select_star'));
  assert.ok(bad.findings.some((f) => f.rule === 'leading_wildcard_like'));
});

test('host plugin serves /sql-fmt-api/analyze and /sql-fmt, /sql-lint commands', async () => {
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

  const fmt = await cmds.get('sql-fmt').handler({ rawInput: 'select id from items limit 5' });
  assert.equal(fmt.kind, 'success');
  assert.ok(fmt.text.includes('SELECT id\nFROM items\nLIMIT 5'));

  const bad = await cmds.get('sql-lint').handler({ rawInput: 'UPDATE users SET role = 1' });
  assert.equal(bad.kind, 'error');
  assert.ok(bad.text.includes('update_without_where'));

  let status, body;
  const req = Readable.from([Buffer.from(JSON.stringify({ sql: 'select id from t where x = 1' }))]);
  req.method = 'POST';
  req.url = '/sql-fmt-api/analyze';
  await route.handler(req, { writeHead: (c) => { status = c; }, end: (v) => { body = JSON.parse(v); } });
  assert.equal(status, 200);
  assert.equal(body.lint.safeForReadOnly, true);
});

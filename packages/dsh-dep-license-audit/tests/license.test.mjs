import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { auditWorkspaceLicenses, classifyLicense } from '../src/license-core.mjs';
import { apply } from '../src/index.mjs';

test('license classifier distinguishes permissive, weak copyleft, and strong copyleft accurately', () => {
  assert.equal(classifyLicense('MIT').risk, 'permissive');
  assert.equal(classifyLicense('Apache-2.0').risk, 'permissive');
  assert.equal(classifyLicense('MPL-2.0').risk, 'weak_copyleft');
  assert.equal(classifyLicense('AGPL-3.0-only').risk, 'strong_copyleft');
  assert.equal(classifyLicense('').risk, 'review');
});

test('auditor inspects package.json + node_modules licenses and exposes /license-audit command', async () => {
  await mkdir('.cache', { recursive: true });
  const ws = await mkdtemp(resolve('.cache/lic-test-'));
  await writeFile(join(ws, 'package.json'), JSON.stringify({
    name: 'demo-proj',
    version: '1.0.0',
    license: 'MIT',
    dependencies: { 'fast-pkg': '^1.0.0', 'gpl-pkg': '^2.0.0' },
  }), 'utf8');
  await mkdir(join(ws, 'node_modules/fast-pkg'), { recursive: true });
  await mkdir(join(ws, 'node_modules/gpl-pkg'), { recursive: true });
  await writeFile(join(ws, 'node_modules/fast-pkg/package.json'), JSON.stringify({ name: 'fast-pkg', version: '1.2.3', license: 'MIT' }), 'utf8');
  await writeFile(join(ws, 'node_modules/gpl-pkg/package.json'), JSON.stringify({ name: 'gpl-pkg', version: '2.0.1', license: 'GPL-3.0' }), 'utf8');

  const res = await auditWorkspaceLicenses(ws);
  assert.equal(res.total, 2);
  assert.equal(res.countsByRisk.permissive, 1);
  assert.equal(res.countsByRisk.strong_copyleft, 1);

  const prev = process.env.DSH_LICENSE_CWD;
  process.env.DSH_LICENSE_CWD = ws;
  try {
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

    const cmd = await cmds.get('license-audit').handler({ rawInput: '' });
    assert.equal(cmd.kind, 'error'); // flags GPL strong_copyleft
    assert.ok(cmd.text.includes('gpl-pkg'));

    let status, body;
    await route.handler(
      { method: 'GET', url: `/license-audit-api/audit?cwd=${encodeURIComponent(ws)}` },
      { writeHead: (c) => { status = c; }, end: (v) => { body = JSON.parse(v); } },
    );
    assert.equal(status, 200);
    assert.equal(body.total, 2);
  } finally {
    if (prev === undefined) delete process.env.DSH_LICENSE_CWD;
    else process.env.DSH_LICENSE_CWD = prev;
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { generateDshPluginScaffold, lintDshPluginManifest } from '../src/scaffold-core.mjs';

test('generateDshPluginScaffold produces valid DSH 0.2.2-rc.5+ manifest and files', () => {
  const s = generateDshPluginScaffold({ slug: 'vector-inspector', command: 'vec-inspect' });
  assert.equal(s.pkgName, 'dsh-vector-inspector');
  assert.equal(s.bareId, 'vector-inspector');
  assert.equal(s.slashCmd, 'vec-inspect');
  assert.ok(s.files['src/client.jsx'].includes('sidebarRightTabs'));
  assert.ok(s.files['scripts/build.mjs'].includes('__ModuleLoader__'));

  const lint = lintDshPluginManifest(s.files['package.json']);
  assert.equal(lint.valid, true);
});

test('lintDshPluginManifest catches missing exports and engines.dsh', () => {
  const bad = lintDshPluginManifest({ name: 'foo', type: 'commonjs' });
  assert.equal(bad.valid, false);
  assert.ok(bad.findings.some((f) => f.field === 'engines.dsh'));
});

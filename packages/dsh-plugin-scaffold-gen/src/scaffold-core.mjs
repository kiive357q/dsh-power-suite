function normalizeSlug(raw) {
  const cleaned = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!cleaned) throw new Error('Plugin slug cannot be empty');
  const bare = cleaned.startsWith('dsh-') ? cleaned.slice(4) : cleaned;
  if (!bare) throw new Error('Plugin slug must include a name after "dsh-"');
  return { bareId: bare, pkgName: `dsh-${bare}` };
}

export function generateDshPluginScaffold({
  slug = 'hello-tool',
  command = '',
  title = '',
  guideOrder = 120,
} = {}) {
  const { bareId, pkgName } = normalizeSlug(slug);
  const slashCmd = String(command || bareId).trim().toLowerCase().replace(/^\/+/, '');
  const displayTitle = title || bareId.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  const apiPrefix = `/${bareId}-api`;

  const packageJson = JSON.stringify({
    name: pkgName,
    version: '0.1.0',
    description: `${displayTitle} plugin for DeepSeek Harness (0.2.2-rc.5+).`,
    type: 'module',
    main: 'lib/index.js',
    exports: {
      '.': './lib/index.js',
      './client': './lib/client.js',
      './package.json': './package.json',
      './cordis.patch.yml': './cordis.patch.yml',
    },
    files: ['lib', 'cordis.patch.yml', 'README.md', 'LICENSE'],
    dsh: {
      bundle: { patch: './cordis.patch.yml' },
      client: {
        platform: 'web',
        inject: [
          '@deepseek-ai/dsh-client-ui-sidebar-right',
          '@deepseek-ai/dsh-client-ui-layout',
          '@deepseek-ai/dsh-client-ui-conversation',
        ],
      },
    },
    scripts: {
      build: 'node scripts/build.mjs',
      test: 'node --test tests/*.test.mjs',
    },
    license: 'MIT',
    engines: { node: '>=22', dsh: '>=0.2.2-rc.5 <0.3.0' },
  }, null, 2);

  const cordisPatch = `- insert:\n    - id: ${bareId}\n      name: '${pkgName}'\n`;

  const serverMjs = [
    `export const name = '${bareId}';`,
    "export const inject = ['webServer'];",
    '',
    'export async function apply(ctx) {',
    '  ctx.effect(() => ctx.webServer.register({',
    "    kind: 'prefix',",
    `    path: '${apiPrefix}',`,
    '    handler: async (_req, res) => {',
    `      const body = JSON.stringify({ ok: true, plugin: '${pkgName}' });`,
    "      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });",
    '      res.end(body);',
    '    },',
    `  }), '${bareId}: http api');`,
    '',
    "  ctx.inject(['commands'], (cmdCtx) => {",
    '    cmdCtx.effect(() => cmdCtx.commands.register({',
    `      name: '${slashCmd}',`,
    `      description: 'Run ${displayTitle} offline (zero tokens)',`,
    "      input: '[text]',",
    `      handler: async (inv) => ({ kind: 'success', text: \`[${displayTitle}] \${inv?.rawInput || 'ready'}\` }),`,
    `    }), '${bareId}: /${slashCmd}');`,
    '  });',
    '}',
  ].join('\n');

  const clientJsx = [
    "import React from 'react';",
    '',
    `const PLUGIN_ID = '${pkgName}';`,
    "export const inject = ['slots'];",
    '',
    `function Panel() { return <div style={{ padding: 12 }}><strong>${displayTitle}</strong></div>; }`,
    '',
    'export function apply(ctx) {',
    '  ctx.effect(() => {',
    "    const tabs = ctx.get('sidebarRightTabs');",
    "    if (!tabs?.register) return () => {};",
    '    return tabs.register({',
    '      id: PLUGIN_ID,',
    `      kind: '${bareId}',`,
    "      priority: 'extension',",
    `      title: () => '${displayTitle}',`,
    `      guide: [{ id: '${bareId}', order: ${Number(guideOrder) || 120}, title: () => '${displayTitle}', description: () => 'Custom DSH extension' }],`,
    '    });',
    `  }, '${bareId}: right tab');`,
    '',
    "  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(",
    "    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },",
    '    () => <Panel />,',
    `  )), '${bareId}: tab body');`,
    '}',
  ].join('\n');

  const buildMjs = [
    "import { build } from 'esbuild';",
    `const id = '${pkgName}';`,
    "await build({ entryPoints: ['src/index.mjs'], outfile: 'lib/index.js', bundle: true, platform: 'node', format: 'esm', target: 'node22', external: ['node:*'] });",
    "await build({ entryPoints: ['src/client.jsx'], outfile: 'lib/client.js', bundle: true, platform: 'browser', format: 'cjs', target: 'chrome130', jsx: 'automatic',",
    "  external: ['react', 'react/jsx-runtime', 'react-dom', 'react-dom/client'],",
    '  banner: { js: `window.__ModuleLoader__.load({id:${JSON.stringify(id)},factory:(require)=>{var module={exports:{}};var exports=module.exports;` },',
    "  footer: { js: 'return module.exports;}});' } });",
  ].join('\n');

  return {
    pkgName,
    bareId,
    slashCmd,
    apiPrefix,
    installCmd: `dsh plugin --profile desktop add ./${pkgName}-0.1.0.tgz`,
    files: {
      'package.json': packageJson,
      'cordis.patch.yml': cordisPatch,
      'scripts/build.mjs': buildMjs,
      'src/index.mjs': serverMjs,
      'src/client.jsx': clientJsx,
    },
  };
}

export function lintDshPluginManifest(rawJson) {
  let pkg;
  try {
    pkg = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
  } catch (err) {
    return { valid: false, findings: [{ severity: 'error', field: 'JSON', message: String(err?.message ?? err) }] };
  }

  const findings = [];
  if (!pkg?.name || !String(pkg.name).startsWith('dsh-')) {
    findings.push({ severity: 'warn', field: 'name', message: 'Recommended DSH plugin package name prefix is "dsh-*".' });
  }
  if (pkg?.type !== 'module') {
    findings.push({ severity: 'error', field: 'type', message: 'Server bundle requires "type": "module".' });
  }
  const exp = pkg?.exports || {};
  for (const key of ['.', './client', './cordis.patch.yml']) {
    if (!exp[key]) {
      findings.push({ severity: 'error', field: `exports["${key}"]`, message: `Missing required export entry "${key}".` });
    }
  }
  if (!pkg?.dsh?.bundle?.patch) {
    findings.push({ severity: 'error', field: 'dsh.bundle.patch', message: 'Missing dsh.bundle.patch pointing to "./cordis.patch.yml".' });
  }
  if (!Array.isArray(pkg?.dsh?.client?.inject) || !pkg.dsh.client.inject.length) {
    findings.push({ severity: 'warn', field: 'dsh.client.inject', message: 'No UI host modules listed in dsh.client.inject.' });
  }
  if (!pkg?.engines?.dsh) {
    findings.push({ severity: 'error', field: 'engines.dsh', message: 'Missing engines.dsh compatibility range (e.g. ">=0.2.2-rc.5 <0.3.0").' });
  }

  return {
    valid: !findings.some((f) => f.severity === 'error'),
    findings,
  };
}

import { createRequire } from 'node:module';
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

let cachedEsbuild = null;

function getEsbuild(rootDir) {
  if (!cachedEsbuild) {
    const req = createRequire(process.env.ESBUILD_RESOLVE_FROM || join(rootDir, 'package.json'));
    cachedEsbuild = req('esbuild');
  }
  return cachedEsbuild;
}

export function minifyCssText(rawCss) {
  return String(rawCss ?? '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{}:;,>~+])\s*/g, '$1')
    .replace(/;}/g, '}')
    .trim();
}

export async function buildDshPlugin({
  rootDir,
  cssFile,
  cssDefine,
  sourcemap = process.env.DSH_SOURCEMAP === '1',
  quiet = false,
}) {
  const { build } = getEsbuild(rootDir);
  const pkg = JSON.parse(await readFile(join(rootDir, 'package.json'), 'utf8'));
  const libDir = join(rootDir, 'lib');
  await mkdir(libDir, { recursive: true });

  if (!sourcemap) {
    const existing = await readdir(libDir).catch(() => []);
    await Promise.all(
      existing
        .filter((f) => f.endsWith('.map'))
        .map((f) => rm(join(libDir, f), { force: true })),
    );
  }

  const rawCss = await readFile(join(rootDir, cssFile), 'utf8');
  const compactCss = minifyCssText(rawCss);

  await Promise.all([
    build({
      entryPoints: [join(rootDir, 'src/index.mjs')],
      outfile: join(libDir, 'index.js'),
      bundle: true,
      platform: 'node',
      format: 'esm',
      target: 'node22',
      external: ['node:*'],
      minifySyntax: true,
      minifyWhitespace: true,
      minifyIdentifiers: false,
      treeShaking: true,
      legalComments: 'none',
      sourcemap,
    }),
    build({
      entryPoints: [join(rootDir, 'src/client.jsx')],
      outfile: join(libDir, 'client.js'),
      bundle: true,
      platform: 'browser',
      format: 'cjs',
      target: 'chrome130',
      jsx: 'automatic',
      external: ['react', 'react/jsx-runtime', 'react-dom', 'react-dom/client'],
      define: {
        'process.env.NODE_ENV': '"production"',
        [cssDefine]: JSON.stringify(compactCss),
      },
      banner: {
        js: `window.__ModuleLoader__.load({id:${JSON.stringify(pkg.name)},factory:(require)=>{var module={exports:{}};var exports=module.exports;`,
      },
      footer: { js: 'return module.exports;}});' },
      minifySyntax: true,
      minifyWhitespace: true,
      minifyIdentifiers: false,
      treeShaking: true,
      legalComments: 'none',
      sourcemap,
    }),
  ]);

  const [serverStat, clientStat] = await Promise.all([
    stat(join(libDir, 'index.js')),
    stat(join(libDir, 'client.js')),
  ]);

  await writeFile(
    join(libDir, 'build-info.json'),
    JSON.stringify({
      package: pkg.name,
      version: pkg.version,
      dsh: pkg.engines?.dsh ?? null,
      serverBytes: serverStat.size,
      clientBytes: clientStat.size,
      minified: true,
      built: new Date().toISOString(),
    }, null, 2),
  );

  if (!quiet) {
    console.log(`Built ${pkg.name}@${pkg.version} (server ${(serverStat.size / 1024).toFixed(1)} KB, client ${(clientStat.size / 1024).toFixed(1)} KB)`);
  }
  return {
    name: pkg.name,
    version: pkg.version,
    serverBytes: serverStat.size,
    clientBytes: clientStat.size,
  };
}

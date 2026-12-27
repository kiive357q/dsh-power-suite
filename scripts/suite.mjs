import { readdir, mkdir, readFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { buildDshPlugin } from './shared-build.mjs';

const execFileAsync = promisify(execFile);
const __dir = dirname(fileURLToPath(import.meta.url));
const root = join(__dir, '..');
const packagesDir = join(root, 'packages');
const distDir = join(root, '.cache', 'packs');

const mode = process.argv[2] || 'all';
const CONCURRENCY = Math.max(2, Number(process.env.SUITE_JOBS || 8));

const dirs = (await readdir(packagesDir, { withFileTypes: true }))
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();

async function runPool(items, limit, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const idx = cursor;
      cursor += 1;
      if (idx >= items.length) break;
      results[idx] = await worker(items[idx], idx);
    }
  });
  await Promise.all(runners);
  return results;
}

async function execCmd(cmd, args, cwd) {
  if (process.platform === 'win32' && cmd.endsWith('.cmd')) {
    const base = cmd.slice(0, -4);
    const { stdout, stderr } = await execFileAsync(
      process.env.ComSpec || 'cmd.exe',
      ['/d', '/s', '/c', base, ...args],
      { cwd, maxBuffer: 8 * 1024 * 1024 },
    );
    return { stdout, stderr };
  }
  const { stdout, stderr } = await execFileAsync(cmd, args, {
    cwd,
    maxBuffer: 8 * 1024 * 1024,
  });
  return { stdout, stderr };
}

const t0 = performance.now();

if (mode === 'build' || mode === 'all') {
  const b0 = performance.now();
  const built = await runPool(dirs, 12, async (name) => {
    const pkgDir = join(packagesDir, name);
    const modUrl = pathToFileURL(join(pkgDir, 'scripts', 'build.mjs')).href;
    const mod = await import(modUrl);
    if (mod.buildOptions) {
      return buildDshPlugin({ ...mod.buildOptions, quiet: true });
    }
    await execCmd('node', ['scripts/build.mjs'], pkgDir);
    const pkg = JSON.parse(await readFile(join(pkgDir, 'package.json'), 'utf8'));
    return { name: pkg.name, version: pkg.version, serverBytes: 0, clientBytes: 0 };
  });
  const totalBytes = built.reduce((acc, x) => acc + (x.serverBytes || 0) + (x.clientBytes || 0), 0);
  console.log(`[BUILD] Built ${built.length} plugins in ${((performance.now() - b0) / 1000).toFixed(2)}s (total minified JS: ${(totalBytes / 1024).toFixed(1)} KB)`);
}

if (mode === 'test' || mode === 'all') {
  const tStart = performance.now();
  await runPool(dirs, CONCURRENCY, async (name) => {
    const pkgDir = join(packagesDir, name);
    const testsDir = join(pkgDir, 'tests');
    const testFiles = (await readdir(testsDir))
      .filter((f) => f.endsWith('.test.mjs'))
      .map((f) => join('tests', f));
    await execCmd(process.execPath, ['--test', ...testFiles], pkgDir);
  });
  console.log(`[TEST]  Verified all ${dirs.length} plugin test suites (${CONCURRENCY} parallel workers) in ${((performance.now() - tStart) / 1000).toFixed(2)}s`);
}

if (mode === 'pack' || mode === 'all') {
  const pStart = performance.now();
  await mkdir(distDir, { recursive: true });
  const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  await runPool(dirs, CONCURRENCY, async (name) => {
    const pkgDir = join(packagesDir, name);
    const args = ['pack', '--ignore-scripts', '--pack-destination', distDir];
    if (process.env.npm_execpath) await execCmd(process.execPath, [process.env.npm_execpath, ...args], pkgDir);
    else await execCmd(npmBin, args, pkgDir);
  });
  console.log(`[PACK]  Packed ${dirs.length} .tgz archives into .cache/packs in ${((performance.now() - pStart) / 1000).toFixed(2)}s`);
}

console.log(`\nSuite pipeline "${mode}" completed across ${dirs.length} plugins in ${((performance.now() - t0) / 1000).toFixed(2)}s.`);

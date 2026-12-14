import { readdir, mkdir, readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dir = dirname(fileURLToPath(import.meta.url));
const root = join(__dir, '..');
const packagesDir = join(root, 'packages');
const distDir = join(root, '.cache', 'packs');

const mode = process.argv[2] || 'all';
const dirs = (await readdir(packagesDir, { withFileTypes: true }))
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();

const run = (cmd, args, cwd) => {
  execFileSync(cmd, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' && cmd.endsWith('.cmd') });
};

if (mode === 'pack' || mode === 'all') {
  await mkdir(distDir, { recursive: true });
}

for (const name of dirs) {
  const pkgDir = join(packagesDir, name);
  const pkg = JSON.parse(await readFile(join(pkgDir, 'package.json'), 'utf8'));
  console.log(`\n=== [${name}@${pkg.version}] (${mode}) ===`);

  if (mode === 'build' || mode === 'all') {
    run('node', ['scripts/build.mjs'], pkgDir);
  }
  if (mode === 'test' || mode === 'all') {
    const testsDir = join(pkgDir, 'tests');
    const testFiles = (await readdir(testsDir)).filter((f) => f.endsWith('.test.mjs')).map((f) => join('tests', f));
    run('node', ['--test', ...testFiles], pkgDir);
  }
  if (mode === 'pack' || mode === 'all') {
    const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    run(npmBin, ['pack', '--pack-destination', distDir], pkgDir);
  }
}

console.log(`\nSuite task "${mode}" completed across ${dirs.length} plugin(s).`);

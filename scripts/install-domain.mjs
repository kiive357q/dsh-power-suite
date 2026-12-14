import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dir = dirname(fileURLToPath(import.meta.url));
const root = join(__dir, '..');
const catalog = JSON.parse(await readFile(join(root, 'CATALOG.json'), 'utf8'));

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const listOnly = args.includes('--list') || args.length === 0;
const profileIdx = args.indexOf('--profile');
const profile = profileIdx >= 0 && args[profileIdx + 1] ? args[profileIdx + 1] : 'desktop';
const packsDirIdx = args.indexOf('--packs-dir');
const packsDir = packsDirIdx >= 0 && args[packsDirIdx + 1] ? args[packsDirIdx + 1] : join(root, '.cache', 'packs');

if (listOnly) {
  console.log(`DSH Power Suite v${catalog.version} — Consolidated Domain Editions (${catalog.totals.plugins} plugins):\n`);
  for (const [id, meta] of Object.entries(catalog.domains)) {
    console.log(`  [${id}] (${meta.count} plugins) — ${meta.title}`);
    console.log(`    ${meta.titleZh}`);
    console.log(`    Packages: ${meta.packages.join(', ')}\n`);
  }
  console.log('Usage:');
  console.log('  node scripts/install-domain.mjs <domain-id|all> [--dry-run] [--profile desktop] [--packs-dir .cache/packs]');
  process.exit(0);
}

const target = args.find((a) => !a.startsWith('--') && a !== profile && a !== packsDir);
const selectedPackages = target === 'all'
  ? catalog.plugins.map((p) => p.name)
  : catalog.domains[target]?.packages;

if (!selectedPackages) {
  console.error(`Unknown domain edition "${target}". Run with --list to view available domains.`);
  process.exit(1);
}

const versionMap = new Map(catalog.plugins.map((p) => [p.name, p.version]));

console.log(`${dryRun ? '[DRY-RUN] ' : ''}Installing edition "${target}" (${selectedPackages.length} plugins) for profile "${profile}"...`);
for (const pkgName of selectedPackages) {
  const ver = versionMap.get(pkgName) || '0.1.0';
  const tgzPath = join(packsDir, `${pkgName}-${ver}.tgz`);
  const cmdStr = `dsh plugin --profile ${profile} add "${tgzPath}"`;
  if (dryRun) {
    console.log(`  ${cmdStr}`);
  } else {
    console.log(`> ${cmdStr}`);
    execFileSync('dsh', ['plugin', '--profile', profile, 'add', tgzPath], { stdio: 'inherit', shell: process.platform === 'win32' });
  }
}

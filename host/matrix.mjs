import { mergeUI } from './ui-report.mjs';
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
  rmSync,
  mkdirSync,
  lstatSync,
} from 'node:fs';
import { tmpdir, availableParallelism, totalmem, release } from 'node:os';
import { existsSync } from 'node:fs';
import { join, dirname, delimiter, isAbsolute } from 'node:path';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import semver from 'semver';
import { install } from './archive.mjs';

const here = import.meta.dirname;
const root = dirname(here);
const json = (file) => JSON.parse(readFileSync(file));
const range = json(join(root, 'package.json')).engines.dsh;
const version = json(
  join(here, 'node_modules/@deepseek-ai/dsh/package.json'),
).version;
const work = mkdtempSync(join(tmpdir(), 'suite-'));
const output = join(root, '.cache', 'validation');
const gitDir = process.env.PATH.split(delimiter).find(
  (dir) =>
    isAbsolute(dir) &&
    existsSync(join(dir, process.platform === 'win32' ? 'git.exe' : 'git')),
);
assert(gitDir, 'Git required');
const env = {
  npm_execpath: process.env.npm_execpath,
  HOME: work,
  USERPROFILE: work,
  APPDATA: work,
  LOCALAPPDATA: work,
  TEMP: work,
  TMP: work,
  DSH_HOME: join(work, 'dsh'),
  SystemRoot: process.env.SystemRoot,
  WINDIR: process.env.SystemRoot,
  ProgramFiles: process.env.ProgramFiles,
  'ProgramFiles(x86)': process.env['ProgramFiles(x86)'],
  npm_config_registry: 'http://127.0.0.1:9/',
  CI: 'true',
  ComSpec: process.env.ComSpec,
  PATHEXT: process.env.PATHEXT,
  PATH: [
    join(here, 'node_modules/.bin'),
    dirname(process.execPath),
    gitDir,
  ].join(delimiter),
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_TERMINAL_PROMPT: '0',
  npm_config_cache: join(work, 'cache'),
  npm_config_offline: 'true',
  npm_config_ignore_scripts: 'true',
  ESBUILD_RESOLVE_FROM: join(here, 'package.json'),
};
const report = {
  started: new Date(),
  node: process.version,
  platform: process.platform,
  release: release(),
  arch: process.arch,
  cpus: availableParallelism(),
  memoryGiB: Math.round(totalmem() / 2 ** 30),
  range,
  version,
  candidates: Object.fromEntries(
    [
      '0.2.1-rc.2',
      '0.2.2-rc.5',
      '0.2.3-alpha.4',
      '0.3.0-rc.5',
      '0.4.0-rc.1',
    ].map((v) => [v, semver.satisfies(v, range)]),
  ),
  ms: {},
  rows: [],
};
let phase, start;
function step(label) {
  if (phase) report.ms[phase] = Math.round(performance.now() - start);
  phase = label;
  start = performance.now();
  if (label) console.log(label);
}
function run(file, args = [], timeout = 30000) {
  return execFileSync(process.execPath, [file, ...args], {
    cwd: work,
    env,
    timeout,
    windowsHide: true,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}
try {
  step('regression');
  run(join(here, 'check.test.mjs'));
  step('preflight');
  assert(
    semver.satisfies(process.version, '>=24.9.0'),
    'DSH CLI requires Node >=24.9.0',
  );
  assert(semver.satisfies(version, range) && version === '0.2.2-rc.5');
  assert(
    run(join(here, 'node_modules/@deepseek-ai/dsh/lib/bin.js'), [
      '--version',
    ]).includes(version),
  );
  const catalog = json(join(root, 'CATALOG.json'));
  assert.equal(catalog.plugins.length, 76);
  for (const dir of ['scripts', 'packages', 'package.json'])
    cpSync(join(root, dir), join(work, dir), {
      recursive: true,
      filter: (path) => {
        if (/[\\/](node_modules|lib|\.cache|\.local-state)$/.test(path))
          return false;
        assert(!lstatSync(path).isSymbolicLink());
        return true;
      },
    });
  for (const action of ['build', 'test', 'audit', 'pack']) {
    step(action);
    if (action === 'audit') {
      run('scripts/audit-matrix.mjs');
      const current = json(join(work, 'CATALOG.json'));
      assert.equal(current.dshEngine, range);
      assert.deepEqual(current.plugins, catalog.plugins);
    } else run('scripts/suite.mjs', [action], 180000);
  }
  step('archive');
  for (const p of catalog.plugins) {
    const row = {
      name: p.name,
      archive: false,
      cli: null,
      load: null,
      ui: null,
    };
    report.rows.push(row);
    row.sha256 = install(work, join(work, 'installed'), p, range);
    row.archive = true;
  }
  step('cli-install');
  const profile = join(env.DSH_HOME, 'profiles', 'matrix');
  mkdirSync(profile, { recursive: true });
  writeFileSync(
    join(profile, 'package.json'),
    JSON.stringify({ name: 'suite-fixture', private: true }),
  );
  const packs = catalog.plugins.map(
    (p) => './.cache/packs/' + p.name + '-' + p.version + '.tgz',
  );

  const cli = join(here, 'node_modules/@deepseek-ai/dsh/lib/bin.js');
  run(
    cli,
    [
      'plugin',
      '--profile',
      'matrix',
      'add',
      ...packs,
      '--offline',
      '--ignore-scripts',
    ],
    120000,
  );
  for (const [i, { name: sample, version }] of catalog.plugins.entries()) {
    const installed = join(profile, 'node_modules', sample);
    assert.equal(json(join(installed, 'package.json')).version, version);
    for (const file of ['lib/index.js', 'lib/client.js', 'cordis.patch.yml']) {
      assert(
        readFileSync(join(installed, file)).equals(
          readFileSync(join(work, 'installed', sample, file)),
        ),
      );
    }
    report.rows[i].cli = true;
  }
  writeFileSync(join(work, 'archives.json'), JSON.stringify(report.rows));
  step('runtime');
  try {
    run(join(here, 'runtime.mjs'));
  } finally {
    if (existsSync(join(work, 'results.json')))
      report.rows = json(join(work, 'results.json'));
  }
  assert(report.rows.every((r) => r.load));
  report.probes = {
    commands: ['/sla 99.95', '/sla 101'],
    http: [200, 400, 404],
    fixtureGate: 403,
  };
  if (process.argv.includes('--browser')) {
    step('browser');
    try {
      run(join(here, 'browser.mjs'), [], 300000);
    } finally {
      const result = join(work, 'ui.json');
      report.browser = mergeUI(
        report.rows,
        existsSync(result) ? json(result) : [],
      );
    }
    assert.equal(
      report.browser.failed + report.browser.skipped,
      0,
      'incomplete browser checks',
    );
    assert.equal(Object.keys(report.browser.domains).length, 6);
    assert(Object.values(report.browser.domains).every((d) => d.local > 0));
  }
} catch (error) {
  report.failure = { phase, code: error.code || 'check' };
  console.error(String(error.stderr || error.message).slice(-1200));
  process.exitCode = 1;
} finally {
  step();
  try {
    rmSync(work, { recursive: true, maxRetries: 4 });
  } catch {
    report.cleanupFailed = true;
    process.exitCode = 1;
  }
  mkdirSync(output, { recursive: true });
  writeFileSync(join(output, 'matrix.json'), JSON.stringify(report, null, 2));
  writeFileSync(
    join(output, 'matrix.md'),
    [
      '# DSH ' + version + ' • ' + (process.exitCode ? 'FAIL' : 'PASS'),
      JSON.stringify(report.ms),
      report.failure?.phase || '',
      '|Plugin|Archive|CLI add|DSH services|Mount|Modal|Interaction|Errors|',
      '|---|---|---|---|---|---|---|---|',
      ...report.rows.map(
        (r) =>
          '|' +
          [
            r.name,
            r.archive,
            r.cli ?? '—',
            r.load ?? '—',
            r.browser?.mount ?? '—',
            r.browser?.modal ?? '—',
            r.reason ?? r.browser?.kind ?? '—',
            r.browser?.errors ?? '—',
          ].join('|') +
          '|',
      ),
    ].join('\n'),
  );
  console.log(report.ms, report.failure || '');
}

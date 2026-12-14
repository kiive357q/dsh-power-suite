import { readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dir = dirname(fileURLToPath(import.meta.url));
const root = join(__dir, '..');
const packagesDir = join(root, 'packages');

export const DOMAIN_EDITIONS = {
  'ai-llm': {
    title: 'AI, Prompt, RAG, SFT & MCP Edition',
    titleZh: 'AI 大模型、提示词、RAG 切片、微调语料与 MCP 专版',
    packages: [
      'dsh-prompt-eval-rubric',
      'dsh-prompt-token-compactor',
      'dsh-rag-chunking-lab',
      'dsh-mcp-config-validator',
      'dsh-json-lines-studio',
      'dsh-session-exporter',
      'dsh-unit-num-converter',
    ],
  },
  'security-auth': {
    title: 'Security, Cryptography, Zero-Trust & Compliance Edition',
    titleZh: '信息安全、密码学、零信任认证、DNS 与合规审计专版',
    packages: [
      'dsh-crypto-codec-lab',
      'dsh-env-template-gen',
      'dsh-dotenv-crypto-seal',
      'dsh-ssl-pem-inspector',
      'dsh-csp-sri-builder',
      'dsh-oauth-pkce-oidclab',
      'dsh-dns-spf-dmarc-lab',
      'dsh-ssh-config-studio',
      'dsh-chmod-cidr-lab',
      'dsh-dep-license-audit',
      'dsh-license-header-gen',
      'dsh-unicode-i18n-lab',
    ],
  },
  'devops-cloud': {
    title: 'DevOps, Containers, K8s, CI/CD & SRE Edition',
    titleZh: '云原生运维、容器编排、CI/CD 与 SRE 可靠性专版',
    packages: [
      'dsh-dockerfile-auditor',
      'dsh-docker-compose-auditor',
      'dsh-yaml-k8s-linter',
      'dsh-github-actions-linter',
      'dsh-cron-systemd-gen',
      'dsh-nginx-caddy-gen',
      'dsh-makefile-task-runner',
      'dsh-log-tailer',
      'dsh-health-monitor',
      'dsh-network-port-atlas',
      'dsh-api-rate-backoff-sim',
      'dsh-gitignore-studio',
      'dsh-python-dep-auditor',
      'dsh-semver-range-lab',
      'dsh-toml-config-lab',
    ],
  },
  'data-sql-schema': {
    title: 'Data Engineering, SQL, Columnar Storage & Schema Edition',
    titleZh: '数据工程、SQL/ERD、Parquet/Arrow 列式存储与 Schema 专版',
    packages: [
      'dsh-sqlite-studio',
      'dsh-sql-formatter-lab',
      'dsh-sql-ddl-erd',
      'dsh-csv-table-lab',
      'dsh-json-schema-lab',
      'dsh-json-diff-patch',
      'dsh-parquet-arrow-sizer',
      'dsh-protobuf-schema-lab',
      'dsh-graphql-schema-lab',
      'dsh-mock-data-gen',
      'dsh-redis-resp-studio',
      'dsh-xml-html-tree',
      'dsh-markdown-table-lab',
      'dsh-regex-cron-lab',
    ],
  },
  'web-api-net': {
    title: 'Web Frontend, HTTP Protocol, Accessibility & CLDR Edition',
    titleZh: 'Web 前端工程、HTTP/HAR 协议分析、无障碍与 CLDR 国际化专版',
    packages: [
      'dsh-openapi-explorer',
      'dsh-webhook-inspector',
      'dsh-http-status-headers',
      'dsh-url-query-studio',
      'dsh-curl-code-converter',
      'dsh-har-waterfall-analyzer',
      'dsh-color-design-studio',
      'dsh-svg-icon-inspector',
      'dsh-css-layout-clamp',
      'dsh-base-datauri-codec',
      'dsh-i18n-plural-cldr',
      'dsh-markdown-preview',
    ],
  },
  'code-science-productivity': {
    title: 'Code Quality, Git, Scientific Research & DSH SDK Edition',
    titleZh: '代码质量、Git 工作流、科研计算（数学/化学/LaTeX/BibTeX）与 DSH 脚手架专版',
    packages: [
      'dsh-tsconfig-eslint-auditor',
      'dsh-ast-complexity-scanner',
      'dsh-snippet-runner',
      'dsh-case-string-lab',
      'dsh-text-diff-lab',
      'dsh-git-stats-heatmap',
      'dsh-git-workflow-coach',
      'dsh-changelog-gen',
      'dsh-mermaid-studio',
      'dsh-ascii-diagram-box',
      'dsh-time-zone-planner',
      'dsh-bibtex-cite-lab',
      'dsh-math-matrix-stats',
      'dsh-latex-formula-lab',
      'dsh-chem-molweight-calc',
      'dsh-plugin-scaffold-gen',
    ],
  },
};

const dirs = (await readdir(packagesDir, { withFileTypes: true }))
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();
const dirSet = new Set(dirs);

const pkgToDomain = new Map();
const manifestErrors = [];

for (const [domainId, meta] of Object.entries(DOMAIN_EDITIONS)) {
  for (const p of meta.packages) {
    if (!dirSet.has(p)) {
      manifestErrors.push(`Domain "${domainId}" references missing package "${p}"`);
    }
    if (pkgToDomain.has(p)) {
      manifestErrors.push(`Package "${p}" is assigned to multiple domains (${pkgToDomain.get(p)}, ${domainId})`);
    }
    pkgToDomain.set(p, domainId);
  }
}

for (const d of dirs) {
  if (!pkgToDomain.has(d)) {
    manifestErrors.push(`Package "${d}" is not assigned to any domain edition`);
  }
}

const maps = {
  pkgName: new Map(),
  cordisId: new Map(),
  httpRoute: new Map(),
  slashCmd: new Map(),
  guideOrder: new Map(),
  overlayOrder: new Map(),
  triggerOrder: new Map(),
};

function record(map, key, pkg) {
  if (!map.has(key)) map.set(key, []);
  map.get(key).push(pkg);
}

const catalogEntries = [];
let totalServerBytes = 0;
let totalClientBytes = 0;

for (const dirName of dirs) {
  const pkgDir = join(packagesDir, dirName);
  const pkg = JSON.parse(await readFile(join(pkgDir, 'package.json'), 'utf8'));
  const cordisTxt = await readFile(join(pkgDir, 'cordis.patch.yml'), 'utf8');
  const indexTxt = await readFile(join(pkgDir, 'src', 'index.mjs'), 'utf8');
  const clientTxt = await readFile(join(pkgDir, 'src', 'client.jsx'), 'utf8');

  if (pkg.name !== dirName) {
    manifestErrors.push(`${dirName}: package.json name mismatch (${pkg.name})`);
  }
  if (!pkg.exports?.['.'] || !pkg.exports?.['./client'] || !pkg.exports?.['./cordis.patch.yml']) {
    manifestErrors.push(`${dirName}: incomplete exports table`);
  }
  if (!pkg.engines?.dsh) {
    manifestErrors.push(`${dirName}: missing engines.dsh`);
  }
  record(maps.pkgName, pkg.name, dirName);

  const cordisMatch = cordisTxt.match(/id:\s*([A-Za-z0-9_-]+)/);
  const cordisId = cordisMatch ? cordisMatch[1] : null;
  if (!cordisId) manifestErrors.push(`${dirName}: missing cordis id`);
  else record(maps.cordisId, cordisId, dirName);

  const routes = [...indexTxt.matchAll(/kind:\s*'prefix',\s*path:\s*'([^']+)'/g)].map((m) => m[1]);
  for (const r of routes) record(maps.httpRoute, r, dirName);

  const commands = [
    ...[...indexTxt.matchAll(/commands\.register\(\{\s*name:\s*'([^']+)'/g)].map((m) => m[1]),
    ...[...indexTxt.matchAll(/\b(?:reg|registerFormatCmd)\(\s*'([^']+)'/g)].map((m) => m[1]),
  ];
  for (const c of commands) record(maps.slashCmd, c, dirName);

  const guideMatch = clientTxt.match(/guide:\s*\[\{\s*id:\s*'[^']+',\s*order:\s*(\d+)/);
  const overlayMatch = clientTxt.match(/name:\s*'shell\.overlay'[^}]*order:\s*(\d+)/);
  const triggerMatch = clientTxt.match(/name:\s*'conversation\.input\.right'[^}]*order:\s*(-?\d+)/);

  const guideOrder = guideMatch ? Number(guideMatch[1]) : null;
  const overlayOrder = overlayMatch ? Number(overlayMatch[1]) : null;
  const triggerOrder = triggerMatch ? Number(triggerMatch[1]) : null;

  if (guideOrder !== null) record(maps.guideOrder, guideOrder, dirName);
  if (overlayOrder !== null) record(maps.overlayOrder, overlayOrder, dirName);
  if (triggerOrder !== null) record(maps.triggerOrder, triggerOrder, dirName);

  const sStat = await stat(join(pkgDir, 'lib', 'index.js'));
  const cStat = await stat(join(pkgDir, 'lib', 'client.js'));
  totalServerBytes += sStat.size;
  totalClientBytes += cStat.size;

  catalogEntries.push({
    name: pkg.name,
    version: pkg.version,
    domain: pkgToDomain.get(pkg.name),
    cordisId,
    commands: commands.map((c) => `/${c}`),
    httpRoutes: routes,
    slots: { guideOrder, overlayOrder, triggerOrder },
    bundleBytes: {
      server: sStat.size,
      client: cStat.size,
      total: sStat.size + cStat.size,
    },
    description: pkg.description,
  });
}

const collisions = {};
let collisionCount = 0;
for (const [namespace, map] of Object.entries(maps)) {
  const dups = [];
  for (const [key, owners] of map.entries()) {
    if (owners.length > 1) {
      dups.push({ key, owners });
      collisionCount += 1;
    }
  }
  collisions[namespace] = dups;
}

const domainSummary = Object.fromEntries(
  Object.entries(DOMAIN_EDITIONS).map(([id, meta]) => [
    id,
    { title: meta.title, titleZh: meta.titleZh, count: meta.packages.length, packages: meta.packages },
  ]),
);

const catalog = {
  suite: 'dsh-power-suite',
  version: '2.0.0',
  dshEngine: '>=0.2.2-rc.5 <0.3.0',
  generatedAt: new Date().toISOString(),
  totals: {
    plugins: catalogEntries.length,
    slashCommands: maps.slashCmd.size,
    httpRoutes: maps.httpRoute.size,
    domainEditions: Object.keys(DOMAIN_EDITIONS).length,
    serverJsBytes: totalServerBytes,
    clientJsBytes: totalClientBytes,
    totalMinifiedJsBytes: totalServerBytes + totalClientBytes,
    manifestErrors: manifestErrors.length,
    collisions: collisionCount,
  },
  domains: domainSummary,
  plugins: catalogEntries,
};

await writeFile(join(root, 'CATALOG.json'), JSON.stringify(catalog, null, 2) + '\n');

console.log(`=== DSH Power Suite Matrix Audit (${catalogEntries.length} plugins) ===`);
console.log(`Domain Editions     : ${Object.entries(domainSummary).map(([k, v]) => `${k}(${v.count})`).join(', ')}`);
console.log(`Unique Cordis IDs   : ${maps.cordisId.size}`);
console.log(`Unique HTTP Routes  : ${maps.httpRoute.size}`);
console.log(`Unique Slash Cmds   : ${maps.slashCmd.size}`);
console.log(`Unique Guide Orders : ${maps.guideOrder.size}`);
console.log(`Unique Modal Orders : ${maps.overlayOrder.size}`);
console.log(`Unique Input Orders : ${maps.triggerOrder.size}`);
console.log(`Total Minified JS   : ${((totalServerBytes + totalClientBytes) / 1024).toFixed(1)} KB (avg ${((totalServerBytes + totalClientBytes) / catalogEntries.length / 1024).toFixed(1)} KB/plugin)`);
console.log(`Manifest Errors     : ${manifestErrors.length}`);
console.log(`Namespace Collisions: ${collisionCount}`);

if (manifestErrors.length || collisionCount > 0) {
  console.error('ERRORS:', { manifestErrors, collisions });
  process.exit(1);
}

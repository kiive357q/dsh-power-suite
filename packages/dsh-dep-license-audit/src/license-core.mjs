/**
 * Offline OSS dependency & SPDX license classifier (Node package.json + node_modules).
 */

import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

export function classifyLicense(rawLic) {
  const lic = typeof rawLic === 'object' && rawLic !== null
    ? String(rawLic.type || 'UNKNOWN')
    : String(rawLic || 'UNKNOWN').trim() || 'UNKNOWN';
  const u = lic.toUpperCase();
  if (/^(MIT|ISC|BSD|APACHE-2\.0|APACHE 2\.0|0BSD|UNLICENSE|CC0-1\.0|ZLIB|BLUEOAK-1\.0\.0)/.test(u) || /\bMIT\b|\bISC\b|\bAPACHE-2\.0\b|\bBSD-/.test(u)) {
    return { license: lic, risk: 'permissive' };
  }
  if (/\b(?:AGPL|GPL|SSPL)\b/.test(u)) {
    return { license: lic, risk: 'strong_copyleft' };
  }
  if (/\b(?:LGPL|MPL|EPL|CDDL|EUPL)\b/.test(u)) {
    return { license: lic, risk: 'weak_copyleft' };
  }
  return { license: lic, risk: 'review' };
}

export async function auditWorkspaceLicenses(cwd) {
  const root = resolve(String(cwd || process.cwd()));
  const pkgPath = join(root, 'package.json');
  if (!existsSync(pkgPath)) {
    throw new Error(`No package.json found in ${root}`);
  }
  const pkg = JSON.parse(await readFile(pkgPath, 'utf8'));
  const deps = [
    ...Object.entries(pkg.dependencies || {}).map(([name, spec]) => ({ name, spec, scope: 'prod' })),
    ...Object.entries(pkg.devDependencies || {}).map(([name, spec]) => ({ name, spec, scope: 'dev' })),
  ];

  const items = [];
  const countsByRisk = { permissive: 0, weak_copyleft: 0, strong_copyleft: 0, review: 0 };
  const countsByLicense = {};

  for (const dep of deps) {
    let installedVersion = null;
    let rawLicense = 'UNKNOWN';
    const depPkgPath = join(root, 'node_modules', ...dep.name.split('/'), 'package.json');
    if (existsSync(depPkgPath)) {
      try {
        const dp = JSON.parse(await readFile(depPkgPath, 'utf8'));
        installedVersion = dp.version || null;
        rawLicense = dp.license || (Array.isArray(dp.licenses) ? dp.licenses.map((l) => l.type || l).join(' OR ') : 'UNKNOWN');
      } catch {}
    }
    const cls = classifyLicense(rawLicense);
    countsByRisk[cls.risk] += 1;
    countsByLicense[cls.license] = (countsByLicense[cls.license] || 0) + 1;
    items.push({
      name: dep.name,
      spec: dep.spec,
      scope: dep.scope,
      installedVersion,
      license: cls.license,
      risk: cls.risk,
    });
  }

  const mdLines = [
    `# Dependency License Audit (${pkg.name || 'project'}@${pkg.version || '0.0.0'})`,
    `- **Project License**: ${pkg.license || 'UNSPECIFIED'}`,
    `- **Total Direct Dependencies**: ${items.length} (Permissive: ${countsByRisk.permissive}, Weak Copyleft: ${countsByRisk.weak_copyleft}, Strong Copyleft: ${countsByRisk.strong_copyleft}, Review/Unknown: ${countsByRisk.review})`,
    '',
    '| Package | Scope | Version | License | Risk |',
    '| --- | --- | --- | --- | --- |',
    ...items.map((it) => `| ${it.name} | ${it.scope} | ${it.installedVersion || it.spec} | ${it.license} | ${it.risk} |`),
  ];

  return {
    ok: true,
    root,
    projectName: pkg.name || '(unnamed)',
    projectLicense: pkg.license || 'UNSPECIFIED',
    total: items.length,
    countsByRisk,
    countsByLicense,
    items,
    markdown: mdLines.join('\n') + '\n',
  };
}

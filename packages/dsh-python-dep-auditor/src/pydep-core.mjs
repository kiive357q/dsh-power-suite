// Consolidated Python requirements.txt & pyproject.toml PEP 508/503 auditor + uv command builder

export function normalizePep503(name) {
  return String(name ?? '').trim().toLowerCase().replace(/[-_.]+/g, '-');
}

export function auditPythonDeps(rawText) {
  const src = String(rawText ?? '');
  const isPyproject = /^\s*\[project\]/m.test(src) || /^\s*\[tool\.poetry/m.test(src);
  const specLines = [];
  const findings = [];

  if (isPyproject) {
    const depBlock = /dependencies\s*=\s*\[([\s\S]*?)\]/m.exec(src);
    if (depBlock) {
      for (const m of depBlock[1].matchAll(/["']([^"']+)["']/g)) {
        specLines.push({ raw: m[1].trim(), line: null });
      }
    }
  } else {
    const lines = src.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const cleaned = lines[i].replace(/\s+#.*$/, '').trim();
      if (!cleaned || cleaned.startsWith('#')) continue;
      if (cleaned.startsWith('--extra-index-url')) {
        findings.push({
          severity: 'error',
          rule: 'PY_EXTRA_INDEX_CONFUSION',
          line: i + 1,
          message: '--extra-index-url enables PyPI dependency confusion attacks; prefer explicit index pinning per package in uv/pip.',
        });
        continue;
      }
      if (cleaned.startsWith('--trusted-host')) {
        findings.push({
          severity: 'error',
          rule: 'PY_TRUSTED_HOST_INSECURE',
          line: i + 1,
          message: '--trusted-host bypasses TLS certificate verification.',
        });
        continue;
      }
      if (cleaned.startsWith('-e ') || cleaned.startsWith('--editable')) {
        findings.push({ severity: 'info', rule: 'PY_EDITABLE_DEP', line: i + 1, message: `Editable dependency "${cleaned}" is non-reproducible in production.` });
        continue;
      }
      if (cleaned.startsWith('-')) continue;
      specLines.push({ raw: cleaned, line: i + 1 });
    }
  }

  const packages = [];
  const seen = new Map();

  for (const item of specLines) {
    const basePart = item.raw.split(';')[0].trim();
    if (/^(?:git\+https?|https?):\/\//i.test(basePart) || basePart.includes(' @ ')) {
      const atIdx = basePart.indexOf(' @ ');
      const name = atIdx > 0 ? basePart.slice(0, atIdx).trim() : basePart;
      if (!/@[0-9a-f]{7,40}/i.test(basePart)) {
        findings.push({ severity: 'warn', rule: 'PY_UNPINNED_VCS', line: item.line, message: `Direct URL/VCS dependency "${name}" is not pinned to a commit hash.` });
      }
      packages.push({ name, normalized: normalizePep503(name), op: '@', version: 'url', pinned: false, raw: item.raw });
      continue;
    }

    const m = /^([A-Za-z0-9_.-]+)(?:\[[^\]]+\])?\s*(?:(===|==|~=|!=|<=|>=|<|>)\s*([^\s,;]+)(.*))?$/.exec(basePart);
    if (!m) continue;
    const [, name, op = '', ver = '', rest = ''] = m;
    const norm = normalizePep503(name);
    if (seen.has(norm)) {
      findings.push({
        severity: 'error',
        rule: 'PY_DUPLICATE_PKG',
        line: item.line,
        message: `Duplicate package "${name}" (PEP 503 normalized "${norm}" already declared).`,
      });
    }
    seen.set(norm, item.raw);

    const pinned = op === '==' && !ver.includes('*');
    if (!op) {
      findings.push({ severity: 'warn', rule: 'PY_UNPINNED', line: item.line, message: `Package "${name}" has no version constraint.` });
    } else if (op === '>=' && !rest.includes('<')) {
      findings.push({ severity: 'info', rule: 'PY_OPEN_UPPER_BOUND', line: item.line, message: `Package "${name}${op}${ver}" has no upper bound or exact pin.` });
    }

    packages.push({ name, normalized: norm, op, version: ver + rest, pinned, raw: item.raw });
  }

  const pinnedCount = packages.filter((p) => p.pinned).length;
  let score = 100;
  for (const f of findings) {
    if (f.severity === 'error') score -= 25;
    else if (f.severity === 'warn') score -= 10;
    else score -= 3;
  }
  score = Math.max(0, score);

  const sortedReqs = [...packages]
    .sort((a, b) => a.normalized.localeCompare(b.normalized))
    .map((p) => p.raw)
    .join('\n');
  const uvCmd = packages.length
    ? `uv add ${packages.map((p) => JSON.stringify(p.raw.split(';')[0].trim())).join(' ')}`
    : '';

  return {
    score,
    sourceKind: isPyproject ? 'pyproject.toml' : 'requirements.txt',
    totalPackages: packages.length,
    pinnedCount,
    packages,
    findings,
    sortedReqs,
    uvCmd,
  };
}

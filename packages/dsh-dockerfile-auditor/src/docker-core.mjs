/**
 * Pure deterministic Dockerfile security & efficiency static auditor (10 rules).
 */

export function auditDockerfile(rawText) {
  const lines = String(rawText || '').split(/\r?\n/);
  const findings = [];
  let stageCount = 0;
  let lastUser = '';
  let hasHealthcheck = false;
  let hasWorkdir = false;

  lines.forEach((rawLine, idx) => {
    const lineNo = idx + 1;
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) return;

    const fromMatch = /^FROM\s+(?:--platform=\S+\s+)?([^\s]+)/i.exec(line);
    if (fromMatch) {
      stageCount += 1;
      const image = fromMatch[1];
      if (!image.includes(':') && !image.includes('@sha256:') && image.toLowerCase() !== 'scratch') {
        findings.push({ line: lineNo, severity: 'medium', rule: 'DF001', message: `Unpinned base image "${image}" (pin explicit tag or @sha256 digest).` });
      } else if (/:latest$/i.test(image)) {
        findings.push({ line: lineNo, severity: 'medium', rule: 'DF002', message: `Avoid mutable ":latest" tag on "${image}".` });
      }
      return;
    }

    if (/^USER\s+/i.test(line)) {
      lastUser = line.replace(/^USER\s+/i, '').trim().toLowerCase();
      return;
    }
    if (/^HEALTHCHECK\s+/i.test(line)) {
      hasHealthcheck = true;
      return;
    }
    if (/^WORKDIR\s+/i.test(line)) {
      hasWorkdir = true;
      const dir = line.replace(/^WORKDIR\s+/i, '').trim();
      if (!dir.startsWith('/') && !dir.startsWith('$')) {
        findings.push({ line: lineNo, severity: 'low', rule: 'DF003', message: `Use an absolute WORKDIR path instead of "${dir}".` });
      }
      return;
    }
    if (/^ADD\s+https?:\/\//i.test(line)) {
      findings.push({ line: lineNo, severity: 'high', rule: 'DF004', message: 'Avoid ADD with remote URLs; use curl/wget with checksum verification.' });
    } else if (/^ADD\s+/i.test(line) && !/\.(?:tar|tgz|gz|bz2|xz)\b/i.test(line)) {
      findings.push({ line: lineNo, severity: 'low', rule: 'DF005', message: 'Prefer COPY over ADD for local files/directories.' });
    }
    if (/^ENV\s+[^\n]*(?:SECRET|PASSWORD|TOKEN|API_KEY)\s*=/i.test(line) || /^ARG\s+[^\n]*(?:SECRET|PASSWORD|TOKEN|API_KEY)\s*=/i.test(line)) {
      findings.push({ line: lineNo, severity: 'high', rule: 'DF006', message: 'Never bake secrets into ENV/ARG layers; use runtime secrets or BuildKit --mount=type=secret.' });
    }
    if (/^RUN\s+.*(?:curl|wget)\s+[^\n|]+\|\s*(?:sh|bash)\b/i.test(line)) {
      findings.push({ line: lineNo, severity: 'high', rule: 'DF007', message: 'Pipe-to-shell remote script execution detected in RUN.' });
    }
    if (/^RUN\s+.*apt-get\s+install/i.test(line) && !/--no-install-recommends/i.test(line)) {
      findings.push({ line: lineNo, severity: 'low', rule: 'DF008', message: 'Add --no-install-recommends and clean /var/lib/apt/lists/* to shrink image size.' });
    }
    if (/^RUN\s+.*\bsudo\b/i.test(line)) {
      findings.push({ line: lineNo, severity: 'medium', rule: 'DF009', message: 'Avoid sudo inside Dockerfile RUN commands.' });
    }
  });

  if (stageCount > 0 && (!lastUser || lastUser === 'root' || lastUser === '0' || lastUser === '0:0')) {
    findings.push({ line: lines.length, severity: 'high', rule: 'DF010', message: 'Final stage runs as root; add a dedicated non-root USER.' });
  }
  if (stageCount > 0 && !hasWorkdir) {
    findings.push({ line: 1, severity: 'low', rule: 'DF011', message: 'Define an explicit WORKDIR.' });
  }
  if (stageCount > 0 && !hasHealthcheck) {
    findings.push({ line: lines.length, severity: 'low', rule: 'DF012', message: 'Consider adding a HEALTHCHECK instruction for production readiness.' });
  }

  const penalty = findings.reduce((acc, f) => acc + (f.severity === 'high' ? 20 : f.severity === 'medium' ? 10 : 4), 0);
  const score = Math.max(0, 100 - penalty);
  return {
    stageCount,
    multiStage: stageCount > 1,
    hasNonRootUser: Boolean(lastUser && lastUser !== 'root' && lastUser !== '0' && lastUser !== '0:0'),
    score,
    grade: score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : 'D',
    findings,
  };
}

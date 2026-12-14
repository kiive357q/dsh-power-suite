// Offline GitHub Actions workflow YAML security & supply-chain auditor

const UNTRUSTED_EXPR_RE = /\$\{\{\s*github\.event\.(?:issue\.title|issue\.body|pull_request\.title|pull_request\.body|pull_request\.head\.ref|comment\.body|review\.body|head_commit\.message)\s*\}\}/i;

export function auditWorkflowYaml(rawYaml) {
  const src = String(rawYaml ?? '');
  const lines = src.split(/\r?\n/);
  const findings = [];
  const actions = [];

  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    const lineNo = i + 1;

    if (UNTRUSTED_EXPR_RE.test(ln)) {
      findings.push({
        severity: 'error',
        rule: 'GHA_SCRIPT_INJECTION',
        line: lineNo,
        message: 'Untrusted GitHub event field interpolated directly via ${{ ... }} (pass through env: variable instead).',
      });
    }

    if (/::(?:set-output|save-state)\b/.test(ln)) {
      findings.push({
        severity: 'warn',
        rule: 'GHA_DEPRECATED_CMD',
        line: lineNo,
        message: 'Deprecated ::set-output / ::save-state command (use $GITHUB_OUTPUT / $GITHUB_STATE).',
      });
    }

    const usesMatch = /^\s*-?\s*uses\s*:\s*["']?([^"'\s#]+)["']?/.exec(ln);
    if (usesMatch) {
      const ref = usesMatch[1];
      if (!ref.startsWith('./') && !ref.startsWith('docker://')) {
        actions.push({ ref, line: lineNo });
        const at = ref.lastIndexOf('@');
        const tag = at >= 0 ? ref.slice(at + 1) : '';
        if (!/^[0-9a-f]{40}$/i.test(tag)) {
          findings.push({
            severity: 'warn',
            rule: 'GHA_UNPINNED_ACTION',
            line: lineNo,
            message: `Action "${ref}" is not pinned to a full 40-char commit SHA.`,
          });
        }
      }
    }
  }

  if (/\bpull_request_target\b/.test(src) && /github\.event\.pull_request\.head\.(?:sha|ref)/.test(src)) {
    findings.push({
      severity: 'error',
      rule: 'GHA_PWN_REQUEST',
      line: null,
      message: 'pull_request_target checks out untrusted PR head ref (critical pwn-request privilege escalation risk).',
    });
  }

  if (/^\s*permissions\s*:\s*write-all\b/m.test(src)) {
    findings.push({
      severity: 'error',
      rule: 'GHA_WRITE_ALL',
      line: null,
      message: 'Workflow grants permissions: write-all to GITHUB_TOKEN (violates least privilege).',
    });
  } else if (!/^\s*permissions\s*:/m.test(src)) {
    findings.push({
      severity: 'warn',
      rule: 'GHA_NO_PERMISSIONS',
      line: null,
      message: 'Missing explicit top-level permissions: block (recommended: permissions: { contents: read }).',
    });
  }

  if (!/^\s*timeout-minutes\s*:/m.test(src)) {
    findings.push({
      severity: 'warn',
      rule: 'GHA_NO_TIMEOUT',
      line: null,
      message: 'Jobs omit timeout-minutes (defaults to 360 minutes; set explicit limit to stop runaway runners).',
    });
  }

  if (!/^\s*concurrency\s*:/m.test(src)) {
    findings.push({
      severity: 'info',
      rule: 'GHA_NO_CONCURRENCY',
      line: null,
      message: 'Consider adding concurrency: with cancel-in-progress: true for PR runs.',
    });
  }

  let score = 100;
  for (const f of findings) {
    if (f.severity === 'error') score -= 26;
    else if (f.severity === 'warn') score -= 10;
    else score -= 4;
  }
  score = Math.max(0, score);
  const grade = score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : score >= 40 ? 'D' : 'F';

  return {
    score,
    grade,
    actionCount: actions.length,
    findings,
    counts: {
      error: findings.filter((f) => f.severity === 'error').length,
      warn: findings.filter((f) => f.severity === 'warn').length,
      info: findings.filter((f) => f.severity === 'info').length,
    },
  };
}

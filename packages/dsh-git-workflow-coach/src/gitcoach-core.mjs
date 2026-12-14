// Consolidated Git branch name slugger, Conventional Commit 1.0.0 linter & PR template builder

export const COMMIT_TYPES = ['feat', 'fix', 'docs', 'style', 'refactor', 'perf', 'test', 'build', 'ci', 'chore', 'revert'];

export function buildBranchName({ type = 'feat', ticket = '', title = '' } = {}) {
  const cleanType = COMMIT_TYPES.includes(String(type).toLowerCase()) ? String(type).toLowerCase() : 'feat';
  const cleanTicket = String(ticket ?? '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  const slug = String(title ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/, '') || 'work-item';

  const branch = cleanTicket ? `${cleanType}/${cleanTicket}-${slug}` : `${cleanType}/${slug}`;
  return { branch, checkoutCmd: `git switch -c ${branch}` };
}

export function lintConventionalCommit(rawMsg) {
  const lines = String(rawMsg ?? '').trim().split(/\r?\n/);
  const header = lines[0] || '';
  const issues = [];

  if (!header) {
    return { valid: false, issues: ['Commit message is empty.'], parsed: null };
  }
  if (header.length > 72) {
    issues.push(`Header length is ${header.length} chars (recommended <= 72).`);
  }

  const m = /^([a-z]+)(?:\(([^)]+)\))?(!)?:\s+(.+)$/.exec(header);
  if (!m) {
    issues.push('Header must match Conventional Commits format: <type>[optional (scope)][!]: <description>');
    return { valid: false, issues, parsed: null };
  }

  const [, type, scope = '', bang = '', subject] = m;
  if (!COMMIT_TYPES.includes(type)) {
    issues.push(`Type "${type}" is non-standard (allowed: ${COMMIT_TYPES.join(', ')}).`);
  }
  if (subject.endsWith('.')) {
    issues.push('Subject should not end with a trailing period.');
  }
  if (/^[A-Z][a-z]/.test(subject)) {
    issues.push('Prefer lowercase start in subject description (e.g. "add retry logic").');
  }
  if (lines.length > 1 && lines[1].trim() !== '') {
    issues.push('Leave a blank line between header and commit body.');
  }

  return {
    valid: issues.length === 0,
    issues,
    parsed: { type, scope, breaking: Boolean(bang), subject },
  };
}

export function buildPrMarkdown({ title = 'Add feature', ticket = '', summary = '', testPlan = 'npm test' } = {}) {
  const header = ticket ? `## ${ticket}: ${title}` : `## ${title}`;
  return [
    header,
    '',
    '### Summary',
    summary ? `- ${summary}` : '- Describe key architectural and behavioral changes.',
    '',
    '### Verification Checklist',
    `- [x] Automated tests pass (\`${testPlan}\`)`,
    '- [x] No secrets, tokens, or debug logs committed',
    '- [ ] Backward compatibility & migration impact reviewed',
  ].join('\n');
}

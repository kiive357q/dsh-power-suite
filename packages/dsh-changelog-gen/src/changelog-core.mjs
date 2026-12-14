/**
 * Pure Conventional Commits parser, Semver calculator & Markdown Release Notes renderer.
 */

const CC_RE = /^([a-zA-Z]+)(?:\(([^)]+)\))?(!)?:\s*(.+)$/;
const SEMVER_RE = /^v?(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z.-]+)?$/;

const TYPE_GROUPS = Object.freeze({
  feat: 'Features',
  fix: 'Bug Fixes',
  perf: 'Performance',
  refactor: 'Refactoring',
  docs: 'Documentation',
  test: 'Tests',
  build: 'Build & CI',
  ci: 'Build & CI',
  chore: 'Maintenance',
  style: 'Maintenance',
});

export function parseConventionalCommit(commit) {
  const subject = String(commit?.subject ?? commit ?? '').trim();
  const body = String(commit?.body ?? '');
  const m = CC_RE.exec(subject);
  const hasFooterBreak = /BREAKING[\s-]CHANGE\s*:/i.test(body);

  if (!m) {
    return {
      hash: commit?.hash || '',
      author: commit?.author || '',
      date: commit?.date || '',
      type: 'other',
      scope: '',
      breaking: hasFooterBreak,
      description: subject,
      group: hasFooterBreak ? 'Breaking Changes' : 'Other Changes',
    };
  }
  const type = m[1].toLowerCase();
  const scope = (m[2] || '').trim();
  const breaking = Boolean(m[3]) || hasFooterBreak;
  const description = m[4].trim();
  return {
    hash: commit?.hash || '',
    author: commit?.author || '',
    date: commit?.date || '',
    type,
    scope,
    breaking,
    description,
    group: TYPE_GROUPS[type] || 'Other Changes',
  };
}

export function bumpSemver(currentTag, parsedCommits) {
  const clean = String(currentTag || '').trim();
  const m = SEMVER_RE.exec(clean);
  const prefix = clean.startsWith('v') || !clean ? 'v' : '';
  let major = m ? Number(m[1]) : 0;
  let minor = m ? Number(m[2]) : 1;
  let patch = m ? Number(m[3]) : 0;

  const list = Array.isArray(parsedCommits) ? parsedCommits : [];
  const hasBreaking = list.some((c) => c.breaking);
  const hasFeat = list.some((c) => c.type === 'feat');

  if (!m) {
    return {
      current: 'none',
      bump: 'initial',
      next: 'v0.1.0',
      reason: 'No existing semver tag found; defaulting to v0.1.0.',
    };
  }
  if (hasBreaking) {
    if (major >= 1) {
      major += 1; minor = 0; patch = 0;
      return { current: clean, bump: 'major', next: `${prefix}${major}.${minor}.${patch}`, reason: 'Contains BREAKING CHANGE commit(s).' };
    }
    minor += 1; patch = 0;
    return { current: clean, bump: 'minor (0.x breaking)', next: `${prefix}${major}.${minor}.${patch}`, reason: 'Pre-1.0 breaking change bumps minor version.' };
  }
  if (hasFeat) {
    minor += 1; patch = 0;
    return { current: clean, bump: 'minor', next: `${prefix}${major}.${minor}.${patch}`, reason: 'Contains feat commit(s).' };
  }
  patch += 1;
  return { current: clean, bump: 'patch', next: `${prefix}${major}.${minor}.${patch}`, reason: 'Bug fixes / maintenance commits only.' };
}

export function renderChangelogMarkdown({ version = 'Unreleased', date, range = '', commits = [], includeChore = false } = {}) {
  const parsed = commits.map((c) => (c.group ? c : parseConventionalCommit(c)));
  const day = date || new Date().toISOString().slice(0, 10);
  const breaking = parsed.filter((c) => c.breaking);
  const byGroup = new Map();

  for (const c of parsed) {
    if (!includeChore && (c.type === 'chore' || c.type === 'style' || c.type === 'ci')) continue;
    if (!byGroup.has(c.group)) byGroup.set(c.group, []);
    byGroup.get(c.group).push(c);
  }

  const formatRow = (c) => {
    const scope = c.scope ? `**${c.scope}**: ` : '';
    const hash = c.hash ? ` (\`${c.hash}\`)` : '';
    return `- ${scope}${c.description}${hash}`;
  };

  const lines = [`## ${version} (${day})`];
  if (range) lines.push(`> Range: \`${range}\` · ${parsed.length} commit(s)`);
  lines.push('');

  if (breaking.length) {
    lines.push('### Breaking Changes');
    for (const c of breaking) lines.push(formatRow(c));
    lines.push('');
  }

  const order = ['Features', 'Bug Fixes', 'Performance', 'Refactoring', 'Documentation', 'Tests', 'Build & CI', 'Maintenance', 'Other Changes'];
  for (const heading of order) {
    const items = byGroup.get(heading);
    if (!items?.length) continue;
    lines.push(`### ${heading}`);
    for (const c of items) lines.push(formatRow(c));
    lines.push('');
  }

  if (lines.length <= 3) {
    lines.push('_No user-facing changes in this range._', '');
  }
  return lines.join('\n').trim() + '\n';
}

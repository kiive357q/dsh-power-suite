/**
 * Safe zero-shell-interpolation Git commit & tag reader for dsh-changelog-gen.
 */

import { execFile } from 'node:child_process';
import { resolve } from 'node:path';
import { promisify } from 'node:util';
import { bumpSemver, parseConventionalCommit, renderChangelogMarkdown } from './changelog-core.mjs';

const execFileAsync = promisify(execFile);
const SAFE_REF_RE = /^[0-9A-Za-z._/-]{1,80}$/;

export async function runGit(cwd, args) {
  const { stdout, stderr } = await execFileAsync('git', args, {
    cwd,
    maxBuffer: 4 * 1024 * 1024,
    windowsHide: true,
  });
  return { stdout, stderr };
}

export async function listTags(cwd, limit = 20) {
  const root = resolve(String(cwd || process.cwd()));
  try {
    const { stdout } = await runGit(root, ['tag', '--sort=-creatordate']);
    const tags = stdout.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).slice(0, limit);
    return { ok: true, root, tags };
  } catch (err) {
    return { ok: false, root, tags: [], error: err.message };
  }
}

export async function generateRepoChangelog(cwd, { since = '', limit = 80, includeChore = false } = {}) {
  const root = resolve(String(cwd || process.cwd()));
  const tagRes = await listTags(root, 20);
  if (!tagRes.ok) throw new Error(tagRes.error || 'Not a Git repository');

  let ref = String(since || '').trim();
  if (!ref && tagRes.tags.length > 0) ref = tagRes.tags[0];
  if (ref && (!SAFE_REF_RE.test(ref) || ref.startsWith('-'))) {
    throw new Error(`Invalid Git ref: ${ref}`);
  }

  const cap = Math.max(1, Math.min(200, Number(limit) || 80));
  const range = ref ? `${ref}..HEAD` : 'HEAD';
  const recSep = '\x1e';
  const fldSep = '\x1f';
  const args = ['log', `-n${cap}`, `--pretty=format:%h${fldSep}%an${fldSep}%ad${fldSep}%s${fldSep}%b${recSep}`, '--date=short'];
  if (ref) args.push(range);

  const { stdout } = await runGit(root, args);
  const rawCommits = stdout
    .split(recSep)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => {
      const [hash, author, date, subject, body = ''] = chunk.split(fldSep);
      return parseConventionalCommit({ hash, author, date, subject, body });
    });

  const semver = bumpSemver(ref, rawCommits);
  const markdown = renderChangelogMarkdown({
    version: semver.next,
    range,
    commits: rawCommits,
    includeChore,
  });

  return {
    ok: true,
    root,
    since: ref || null,
    range,
    tags: tagRes.tags,
    commitCount: rawCommits.length,
    semver,
    commits: rawCommits,
    markdown,
  };
}

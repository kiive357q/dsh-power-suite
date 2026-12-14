/**
 * Safe zero-shell-interpolation Git commit analytics & 84-day (12-week) heatmap aggregator.
 */

import { execFile } from 'node:child_process';
import { resolve } from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function runGit(cwd, args) {
  const { stdout } = await execFileAsync('git', args, { cwd, maxBuffer: 4 * 1024 * 1024, windowsHide: true });
  return stdout;
}

export function aggregateCommitStats(commits, days = 84, now = new Date()) {
  const span = Math.max(7, Math.min(365, Number(days) || 84));
  const byDay = new Map();
  const byAuthor = new Map();
  const byWeekday = [0, 0, 0, 0, 0, 0, 0];

  for (const c of commits) {
    const day = String(c.date || '').slice(0, 10);
    if (day) {
      byDay.set(day, (byDay.get(day) || 0) + 1);
      const dt = new Date(`${day}T00:00:00Z`);
      if (!Number.isNaN(dt.getTime())) byWeekday[dt.getUTCDay()] += 1;
    }
    const author = c.author || 'Unknown';
    byAuthor.set(author, (byAuthor.get(author) || 0) + 1);
  }

  const cells = [];
  let maxDayCount = 0;
  for (let offset = span - 1; offset >= 0; offset -= 1) {
    const dt = new Date(now);
    dt.setUTCDate(dt.getUTCDate() - offset);
    const key = dt.toISOString().slice(0, 10);
    const count = byDay.get(key) || 0;
    if (count > maxDayCount) maxDayCount = count;
    cells.push({ day: key, count, weekday: dt.getUTCDay() });
  }

  const topAuthors = [...byAuthor.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([author, count]) => ({ author, count }));

  return {
    totalCommits: commits.length,
    activeDays: byDay.size,
    maxDayCount,
    weekdayNames: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    byWeekday,
    topAuthors,
    cells,
  };
}

export async function collectRepoStats(cwd, days = 84) {
  const root = resolve(String(cwd || process.cwd()));
  const span = Math.max(7, Math.min(365, Number(days) || 84));
  const sep = '\x1f';
  let raw = '';
  try {
    raw = await runGit(root, ['log', `--since=${span} days ago`, `--pretty=format:%ad${sep}%an`, '--date=short']);
  } catch (err) {
    throw new Error(err?.stderr || err?.message || 'Not a Git repository');
  }
  const commits = raw
    .split(/\r?\n/)
    .filter(Boolean)
    .map((ln) => {
      const [date, author] = ln.split(sep);
      return { date, author };
    });
  return { ok: true, root, days: span, ...aggregateCommitStats(commits, span) };
}

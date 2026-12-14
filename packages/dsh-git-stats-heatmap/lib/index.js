// src/stats-core.mjs
import { execFile } from "node:child_process";
import { resolve } from "node:path";
import { promisify } from "node:util";
var execFileAsync = promisify(execFile);
async function runGit(cwd, args) {
  const { stdout } = await execFileAsync("git", args, { cwd, maxBuffer: 4 * 1024 * 1024, windowsHide: true });
  return stdout;
}
function aggregateCommitStats(commits, days = 84, now = /* @__PURE__ */ new Date()) {
  const span = Math.max(7, Math.min(365, Number(days) || 84));
  const byDay = /* @__PURE__ */ new Map();
  const byAuthor = /* @__PURE__ */ new Map();
  const byWeekday = [0, 0, 0, 0, 0, 0, 0];
  for (const c of commits) {
    const day = String(c.date || "").slice(0, 10);
    if (day) {
      byDay.set(day, (byDay.get(day) || 0) + 1);
      const dt = /* @__PURE__ */ new Date(`${day}T00:00:00Z`);
      if (!Number.isNaN(dt.getTime())) byWeekday[dt.getUTCDay()] += 1;
    }
    const author = c.author || "Unknown";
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
  const topAuthors = [...byAuthor.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([author, count]) => ({ author, count }));
  return {
    totalCommits: commits.length,
    activeDays: byDay.size,
    maxDayCount,
    weekdayNames: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    byWeekday,
    topAuthors,
    cells
  };
}
async function collectRepoStats(cwd, days = 84) {
  const root = resolve(String(cwd || process.cwd()));
  const span = Math.max(7, Math.min(365, Number(days) || 84));
  const sep = "";
  let raw = "";
  try {
    raw = await runGit(root, ["log", `--since=${span} days ago`, `--pretty=format:%ad${sep}%an`, "--date=short"]);
  } catch (err) {
    throw new Error(err?.stderr || err?.message || "Not a Git repository");
  }
  const commits = raw.split(/\r?\n/).filter(Boolean).map((ln) => {
    const [date, author] = ln.split(sep);
    return { date, author };
  });
  return { ok: true, root, days: span, ...aggregateCommitStats(commits, span) };
}

// src/index.mjs
var name = "git-stats-heatmap";
var inject = ["webServer"];
function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store"
  });
  res.end(body);
}
async function apply(ctx) {
  const defaultCwd = () => process.env.DSH_GIT_STATS_CWD || process.cwd();
  ctx.effect(() => ctx.webServer.register({
    kind: "prefix",
    path: "/git-stats-api",
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, "http://127.0.0.1");
        const sub = url.pathname.slice("/git-stats-api".length) || "/";
        if (req.method === "GET" && sub === "/stats") {
          const cwd = url.searchParams.get("cwd") || defaultCwd();
          const days = Number(url.searchParams.get("days") || "84");
          sendJson(res, 200, await collectRepoStats(cwd, days));
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "git-stats-heatmap: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "git-stats",
      description: "Show Git commit activity, active days & top contributors over last N days (zero tokens)",
      input: "[days=84]",
      handler: async (inv) => {
        const days = Number(String(inv?.rawInput ?? "").trim()) || 84;
        try {
          const s = await collectRepoStats(defaultCwd(), days);
          const authors = s.topAuthors.slice(0, 5).map((a) => `\u2022 ${a.author}: ${a.count} commits`);
          return {
            kind: "success",
            text: `Git Activity (last ${s.days}d): ${s.totalCommits} commit(s) across ${s.activeDays} active day(s) (peak ${s.maxDayCount}/day)
${authors.join("\n") || "No commits in window."}`
          };
        } catch (err) {
          return { kind: "error", text: `Git stats error: ${err.message}` };
        }
      }
    }), "git-stats-heatmap: /git-stats");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

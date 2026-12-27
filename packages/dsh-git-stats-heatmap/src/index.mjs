import { collectRepoStats } from './stats-core.mjs';

export const name = 'git-stats-heatmap';
export const inject = ['webServer'];

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

export async function apply(ctx) {
  const defaultCwd = () => process.env.DSH_GIT_STATS_CWD || process.cwd();

  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/git-stats-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/git-stats-api'.length) || '/';
        if (req.method === 'GET' && sub === '/stats') {
          const cwd = url.searchParams.get('cwd') || defaultCwd();
          const days = Number(url.searchParams.get('days') || '84');
          sendJson(res, 200, await collectRepoStats(cwd, days));
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'git-stats-heatmap: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'git-stats',
      description: 'Show Git commit activity, active days & top contributors over last N days (zero tokens)',
      input: { hint: '[days=84]' },
      handler: async (inv) => {
        const days = Number(String(inv?.rawInput ?? '').trim()) || 84;
        try {
          const s = await collectRepoStats(defaultCwd(), days);
          const authors = s.topAuthors.slice(0, 5).map((a) => `• ${a.author}: ${a.count} commits`);
          return {
            kind: 'success',
            text: `Git Activity (last ${s.days}d): ${s.totalCommits} commit(s) across ${s.activeDays} active day(s) (peak ${s.maxDayCount}/day)\n${authors.join('\n') || 'No commits in window.'}`,
          };
        } catch (err) {
          return { kind: 'error', text: `Git stats error: ${err.message}` };
        }
      },
    }), 'git-stats-heatmap: /git-stats');
  });
}

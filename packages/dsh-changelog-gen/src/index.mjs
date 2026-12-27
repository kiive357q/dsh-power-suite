import { bumpSemver, parseConventionalCommit, renderChangelogMarkdown } from './changelog-core.mjs';
import { generateRepoChangelog, listTags } from './git-commits.mjs';

export const name = 'changelog-gen';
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

async function readJsonBody(req, maxBytes = 256 * 1024) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) {
      const err = new Error('Payload too large');
      err.status = 413;
      throw err;
    }
    chunks.push(chunk);
  }
  if (!size) return {};
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export async function apply(ctx) {
  const defaultCwd = () => process.env.DSH_CHANGELOG_CWD || process.cwd();

  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/changelog-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/changelog-api'.length) || '/';
        const cwd = url.searchParams.get('cwd') || defaultCwd();

        if (req.method === 'GET' && sub === '/tags') {
          sendJson(res, 200, await listTags(cwd));
          return;
        }
        if (req.method === 'GET' && sub === '/generate') {
          const since = url.searchParams.get('since') || '';
          const limit = Number(url.searchParams.get('limit') || '80');
          const includeChore = url.searchParams.get('includeChore') === '1';
          sendJson(res, 200, await generateRepoChangelog(cwd, { since, limit, includeChore }));
          return;
        }
        if (req.method === 'POST' && sub === '/preview') {
          const body = await readJsonBody(req);
          const lines = String(body.text || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
          const commits = lines.map((subject) => parseConventionalCommit({ subject }));
          const semver = bumpSemver(body.currentVersion || 'v0.1.0', commits);
          const markdown = renderChangelogMarkdown({
            version: body.targetVersion || semver.next,
            commits,
            includeChore: Boolean(body.includeChore),
          });
          sendJson(res, 200, { ok: true, semver, commitCount: commits.length, markdown });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'changelog-gen: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'changelog',
      description: 'Generate grouped Conventional Commits Markdown changelog since last tag (zero tokens)',
      input: { hint: '[since-tag]' },
      handler: async (inv) => {
        const since = String(inv?.rawInput ?? '').trim();
        try {
          const out = await generateRepoChangelog(defaultCwd(), { since });
          return { kind: 'success', text: out.markdown };
        } catch (err) {
          return { kind: 'error', text: `Changelog error: ${err.message}` };
        }
      },
    }), 'changelog-gen: /changelog');

    cmdCtx.effect(() => commands.register({
      name: 'next-version',
      description: 'Recommend the next Semver version based on Conventional Commits since last tag (zero tokens)',
      handler: async () => {
        try {
          const out = await generateRepoChangelog(defaultCwd());
          return {
            kind: 'success',
            text: `Current: ${out.semver.current} -> Recommended: ${out.semver.next} (${out.semver.bump}) · ${out.semver.reason} [${out.commitCount} commits]`,
          };
        } catch (err) {
          return { kind: 'error', text: `Next-version error: ${err.message}` };
        }
      },
    }), 'changelog-gen: /next-version');
  });
}

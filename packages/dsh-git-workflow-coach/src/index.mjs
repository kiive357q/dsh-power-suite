import { buildBranchName, buildPrMarkdown, lintConventionalCommit } from './gitcoach-core.mjs';

export const name = 'git-workflow-coach';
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

async function readJsonBody(req, maxBytes = 64 * 1024) {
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
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/git-coach-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/git-coach-api'.length) || '/';
        if (req.method === 'POST' && sub === '/lint') {
          const body = await readJsonBody(req);
          sendJson(res, 200, {
            ok: true,
            branch: buildBranchName(body),
            commit: lintConventionalCommit(body.commitMsg ?? ''),
            pr: buildPrMarkdown(body),
          });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'git-workflow-coach: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'branch-name',
      description: 'Generate a clean Conventional Git branch name & git switch command offline (zero tokens)',
      input: { hint: '<type> <title>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '').trim();
        const sp = raw.search(/\s/);
        if (sp === -1) return { kind: 'error', text: 'Usage: /branch-name feat Add token compactor' };
        const type = raw.slice(0, sp);
        const title = raw.slice(sp + 1);
        const r = buildBranchName({ type, title });
        return { kind: 'success', text: `${r.branch}\n${r.checkoutCmd}` };
      },
    }), 'git-workflow-coach: /branch-name');

    cmdCtx.effect(() => commands.register({
      name: 'commit-lint',
      description: 'Validate a commit message against Conventional Commits 1.0.0 rules offline (zero tokens)',
      input: { hint: '<commit-message>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '').trim();
        if (!raw) return { kind: 'error', text: 'Usage: /commit-lint feat(router): add retry jitter' };
        const r = lintConventionalCommit(raw);
        if (r.valid) {
          return { kind: 'success', text: `VALID Conventional Commit [type=${r.parsed.type}, scope=${r.parsed.scope || 'none'}, breaking=${r.parsed.breaking}]` };
        }
        return { kind: 'error', text: `INVALID (${r.issues.length} issue(s)):\n${r.issues.map((x) => `• ${x}`).join('\n')}` };
      },
    }), 'git-workflow-coach: /commit-lint');
  });
}

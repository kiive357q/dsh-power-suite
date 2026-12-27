import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import {
  parseJustfileRecipes,
  parseMakefileTargets,
  parsePackageJsonScripts,
  parsePyprojectTasks,
} from './tasks-core.mjs';

export const name = 'makefile-task-runner';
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

async function readIfExists(filePath) {
  try {
    return await readFile(filePath, 'utf8');
  } catch {
    return null;
  }
}

export async function discoverWorkspaceTasks(dir) {
  const cwd = resolve(dir || process.cwd());
  const [pkg, mk, mkLower, just, py] = await Promise.all([
    readIfExists(join(cwd, 'package.json')),
    readIfExists(join(cwd, 'Makefile')),
    readIfExists(join(cwd, 'makefile')),
    readIfExists(join(cwd, 'justfile')),
    readIfExists(join(cwd, 'pyproject.toml')),
  ]);

  const tasks = [];
  if (pkg) tasks.push(...parsePackageJsonScripts(pkg));
  if (mk || mkLower) tasks.push(...parseMakefileTargets(mk || mkLower));
  if (just) tasks.push(...parseJustfileRecipes(just));
  if (py) tasks.push(...parsePyprojectTasks(py));

  const sources = [...new Set(tasks.map((t) => t.source))];
  return { cwd, count: tasks.length, sources, tasks };
}

export async function apply(ctx) {
  const defaultCwd = () => process.env.DSH_TASKS_CWD || process.cwd();

  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/tasks-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/tasks-api'.length) || '/';
        if (req.method === 'GET' && sub === '/discover') {
          const cwd = url.searchParams.get('cwd') || defaultCwd();
          sendJson(res, 200, { ok: true, ...(await discoverWorkspaceTasks(cwd)) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'makefile-task-runner: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'tasks',
      description: 'Discover scripts & targets from package.json, Makefile, justfile & pyproject.toml (read-only, zero tokens)',
      input: { hint: '[workspace-dir]' },
      handler: async (inv) => {
        const dir = String(inv?.rawInput ?? '').trim() || defaultCwd();
        const r = await discoverWorkspaceTasks(dir);
        if (!r.count) return { kind: 'success', text: `No package.json / Makefile / justfile / pyproject.toml tasks found in ${r.cwd}` };
        const lines = [
          `Discovered ${r.count} task(s) from [${r.sources.join(', ')}] in ${r.cwd}:`,
          ...r.tasks.slice(0, 30).map((t) => `  [${t.source}] ${t.run} — ${t.detail.slice(0, 80)}`),
        ];
        return { kind: 'success', text: lines.join('\n') };
      },
    }), 'makefile-task-runner: /tasks');
  });
}

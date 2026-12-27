import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { composeGitignore, GITIGNORE_PRESETS, testGitignorePath } from './gi-core.mjs';

export const name = 'gitignore-studio';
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
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/gitignore-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/gitignore-api'.length) || '/';
        if (req.method === 'POST' && sub === '/compose') {
          const body = await readJsonBody(req);
          const presets = Array.isArray(body.presets) ? body.presets : ['node'];
          sendJson(res, 200, { ok: true, content: composeGitignore(presets), available: Object.keys(GITIGNORE_PRESETS) });
          return;
        }
        if (req.method === 'POST' && sub === '/test') {
          const body = await readJsonBody(req);
          const resObj = testGitignorePath(body.rules ?? '', body.path ?? '', { isDir: Boolean(body.isDir) });
          sendJson(res, 200, { ok: true, ...resObj });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'gitignore-studio: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'gi-compose',
      description: 'Generate a deduplicated .gitignore from presets (node,python,rust,go,docker,ai-ml,macos,windows,ide) (zero tokens)',
      input: { hint: '<preset1,preset2,...>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '').trim();
        const presets = raw ? raw.split(/[,\s]+/).filter(Boolean) : ['node', 'python', 'macos', 'windows'];
        const out = composeGitignore(presets);
        if (!out) return { kind: 'error', text: `Unknown presets. Available: ${Object.keys(GITIGNORE_PRESETS).join(', ')}` };
        return { kind: 'success', text: out.trimEnd() };
      },
    }), 'gitignore-studio: /gi-compose');

    cmdCtx.effect(() => commands.register({
      name: 'gi-test',
      description: 'Test if a path matches a .gitignore pattern or local .gitignore file (zero tokens)',
      input: { hint: '<pattern-or-gitignore-file> <target-path>' },
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        if (parts.length < 2) return { kind: 'error', text: 'Usage: /gi-test <pattern-or-.gitignore> <path>' };
        let rules = parts[0];
        try {
          if (parts[0].includes('gitignore') || parts[0].includes('/') || parts[0].includes('\\')) {
            rules = await readFile(resolve(parts[0]), 'utf8');
          }
        } catch {
          // treat as inline pattern
        }
        const r = testGitignorePath(rules, parts[1]);
        const detail = r.matchedRule ? `matched rule "${r.matchedRule}" (line ${r.matchedLine})` : 'no matching rule';
        return { kind: 'success', text: `${r.path} -> ${r.ignored ? 'IGNORED' : 'TRACKED'} (${detail})` };
      },
    }), 'gitignore-studio: /gi-test');
  });
}

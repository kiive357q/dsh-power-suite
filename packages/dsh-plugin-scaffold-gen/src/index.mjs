import { generateDshPluginScaffold, lintDshPluginManifest } from './scaffold-core.mjs';

export const name = 'plugin-scaffold-gen';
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
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/dsh-scaffold-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/dsh-scaffold-api'.length) || '/';
        if (req.method === 'GET' && sub === '/generate') {
          sendJson(res, 200, {
            ok: true,
            ...generateDshPluginScaffold({
              slug: url.searchParams.get('slug') || 'hello-tool',
              command: url.searchParams.get('cmd') || '',
              guideOrder: url.searchParams.get('order') || 120,
            }),
          });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'plugin-scaffold-gen: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'dsh-init',
      description: 'Generate a DeepSeek Harness (0.2.2-rc.5+) Cordis + React plugin scaffold offline (zero tokens)',
      input: { hint: '<plugin-slug> [slash-cmd]' },
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        if (!parts.length) return { kind: 'error', text: 'Usage: /dsh-init my-widget my-cmd' };
        try {
          const s = generateDshPluginScaffold({ slug: parts[0], command: parts[1] || '' });
          return {
            kind: 'success',
            text: [
              `Scaffolded ${s.pkgName} (Cordis id: ${s.bareId}, command: /${s.slashCmd}, route: ${s.apiPrefix})`,
              `--- cordis.patch.yml ---\n${s.files['cordis.patch.yml'].trim()}`,
              `--- package.json ---\n${s.files['package.json']}`,
              `Install when packed: ${s.installCmd}`,
            ].join('\n\n'),
          };
        } catch (err) {
          return { kind: 'error', text: String(err?.message ?? err) };
        }
      },
    }), 'plugin-scaffold-gen: /dsh-init');

    cmdCtx.effect(() => commands.register({
      name: 'dsh-manifest-lint',
      description: 'Validate a DSH plugin package.json manifest against 0.2.2-rc.5+ bundle requirements offline',
      input: { hint: '<packageJson>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '').trim();
        if (!raw) return { kind: 'error', text: 'Usage: /dsh-manifest-lint {"name":"dsh-demo",...}' };
        const r = lintDshPluginManifest(raw);
        const lines = [
          `DSH Manifest Status: ${r.valid ? 'VALID' : 'INVALID'}`,
          ...r.findings.map((f) => `  [${f.severity.toUpperCase()}] ${f.field}: ${f.message}`),
        ];
        return { kind: r.valid ? 'success' : 'error', text: lines.join('\n') };
      },
    }), 'plugin-scaffold-gen: /dsh-manifest-lint');
  });
}

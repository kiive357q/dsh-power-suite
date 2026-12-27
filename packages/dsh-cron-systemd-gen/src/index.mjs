import { generateSystemdBundle, generateWindowsTask } from './systemd-core.mjs';

export const name = 'cron-systemd-gen';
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
    path: '/systemd-gen-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/systemd-gen-api'.length) || '/';
        if (req.method === 'POST' && sub === '/generate') {
          const body = await readJsonBody(req);
          const systemd = generateSystemdBundle(body);
          const winTask = generateWindowsTask(body);
          sendJson(res, 200, { ok: true, systemd, winTask });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'cron-systemd-gen: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'systemd-gen',
      description: 'Generate a hardened Linux systemd .service unit offline (zero tokens)',
      input: { hint: '<service-name> <exec-start-cmd>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '').trim();
        const sp = raw.search(/\s/);
        if (sp === -1) return { kind: 'error', text: 'Usage: /systemd-gen my-api /usr/bin/node /opt/app/index.js' };
        const svcName = raw.slice(0, sp).trim();
        const execStart = raw.slice(sp + 1).trim();
        const b = generateSystemdBundle({ name: svcName, execStart, hardened: true });
        return { kind: 'success', text: `# /etc/systemd/system/${b.unitName}.service\n${b.service}\n\n# Enable:\n${b.installCmd}` };
      },
    }), 'cron-systemd-gen: /systemd-gen');
  });
}

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_TARGETS, probeAllEndpoints, probeEndpoint, validateProbeUrl } from './prober.mjs';

export const name = 'health-monitor';
export const inject = ['webServer'];

function storeFile() {
  const base = process.env.DSH_HOME ?? fileURLToPath(new URL('../.local-state/', import.meta.url));
  return resolve(join(base, 'customizations', 'health-monitor', 'targets.json'));
}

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
  const file = storeFile();
  let targets = [...DEFAULT_TARGETS];
  try {
    const saved = JSON.parse(await readFile(file, 'utf8'));
    if (Array.isArray(saved.targets) && saved.targets.length) targets = saved.targets;
  } catch {}

  const persist = async () => {
    await mkdir(resolve(file, '..'), { recursive: true });
    await writeFile(file, JSON.stringify({ version: 1, targets }, null, 2), 'utf8');
  };

  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/health-monitor-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/health-monitor-api'.length) || '/';

        if (req.method === 'GET' && sub === '/check') {
          const results = await probeAllEndpoints(targets);
          const onlineCount = results.filter((r) => r.online).length;
          sendJson(res, 200, { ok: true, onlineCount, total: results.length, results });
          return;
        }
        if (req.method === 'POST' && sub === '/targets') {
          const body = await readJsonBody(req);
          const safeUrl = validateProbeUrl(body.url);
          const nameText = String(body.name || safeUrl).trim().slice(0, 64);
          const id = String(body.id || nameText.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || `svc-${Date.now().toString(36)}`).slice(0, 40);
          const item = { id, name: nameText, url: safeUrl };
          const idx = targets.findIndex((t) => t.id === id);
          if (idx >= 0) targets[idx] = item;
          else targets.push(item);
          await persist();
          sendJson(res, 200, { ok: true, target: item, targets });
          return;
        }
        if (req.method === 'DELETE' && sub === '/targets') {
          const id = String(url.searchParams.get('id') || '').trim();
          targets = targets.filter((t) => t.id !== id);
          await persist();
          sendJson(res, 200, { ok: true, deleted: id, targets });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'health-monitor: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'probe',
      description: 'Probe a single HTTP/HTTPS endpoint for status code & latency (zero tokens)',
      input: { hint: '<url>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '').trim();
        if (!raw) return { kind: 'error', text: 'Usage: /probe http://127.0.0.1:4000/sys/health' };
        try {
          const r = await probeEndpoint({ name: raw, url: raw });
          return {
            kind: r.online ? 'success' : 'error',
            text: r.online
              ? `UP ${r.status} (${r.latencyMs}ms) — ${r.url}`
              : `DOWN (${r.status || r.error}, ${r.latencyMs}ms) — ${r.url}`,
          };
        } catch (err) {
          return { kind: 'error', text: `Probe rejected: ${err.message}` };
        }
      },
    }), 'health-monitor: /probe');

    cmdCtx.effect(() => commands.register({
      name: 'services-health',
      description: 'Check all configured local dev & AI endpoints concurrently (zero tokens)',
      handler: async () => {
        const results = await probeAllEndpoints(targets);
        const rows = results.map((r) => `• [${r.online ? 'UP' : 'DOWN'}] ${r.name} — ${r.online ? `HTTP ${r.status}` : r.error || `HTTP ${r.status}`} (${r.latencyMs}ms)`);
        const up = results.filter((r) => r.online).length;
        return { kind: 'success', text: `Services Health (${up}/${results.length} online):\n${rows.join('\n')}` };
      },
    }), 'health-monitor: /services-health');
  });
}

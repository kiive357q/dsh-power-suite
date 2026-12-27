import { formatMockOutput, PRESET_NAMES } from './mock-core.mjs';

export const name = 'mock-data-gen';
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

function parseCmdArgs(raw) {
  const parts = String(raw ?? '').trim().split(/\s+/).filter(Boolean);
  let preset = 'users';
  let count = 5;
  let seed = 42;
  if (parts[0] && PRESET_NAMES.includes(parts[0])) {
    preset = parts[0];
    if (parts[1]) count = Number(parts[1]) || 5;
    if (parts[2]) seed = Number(parts[2]) || 42;
  } else if (parts[0] && !Number.isNaN(Number(parts[0]))) {
    count = Number(parts[0]) || 5;
    if (parts[1]) seed = Number(parts[1]) || 42;
  }
  return { preset, count, seed };
}

export async function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/mock-data-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/mock-data-api'.length) || '/';
        if (req.method === 'POST' && sub === '/generate') {
          const body = await readJsonBody(req);
          const result = formatMockOutput(body);
          sendJson(res, 200, { ok: true, ...result });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'mock-data-gen: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    const registerFormatCmd = (cmdName, format, desc) => {
      cmdCtx.effect(() => commands.register({
        name: cmdName,
        description: desc,
        input: { hint: '[preset=users|orders|events|products] [count=5] [seed=42]' },
        handler: async (inv) => {
          const args = parseCmdArgs(inv?.rawInput);
          const res = formatMockOutput({ ...args, format });
          return {
            kind: 'success',
            text: `Generated ${res.count} ${res.preset} row(s) [seed=${res.seed}, ${format.toUpperCase()}]:\n${res.output.slice(0, 3200)}`,
          };
        },
      }), `mock-data-gen: /${cmdName}`);
    };

    registerFormatCmd('mock-json', 'json', 'Generate deterministic seeded mock JSON rows offline (zero tokens)');
    registerFormatCmd('mock-csv', 'csv', 'Generate deterministic seeded RFC 4180 CSV rows offline (zero tokens)');
    registerFormatCmd('mock-sql', 'sql', 'Generate deterministic seeded SQL INSERT statements offline (zero tokens)');
  });
}

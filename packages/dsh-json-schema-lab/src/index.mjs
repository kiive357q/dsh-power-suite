import {
  formatJson,
  jsonToJsonSchema,
  jsonToTypeScript,
  jsonToYaml,
  minifyJson,
  queryJsonPath,
} from './json-core.mjs';

export const name = 'json-schema-lab';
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

async function readJsonBody(req, maxBytes = 512 * 1024) {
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
    path: '/json-lab-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/json-lab-api'.length) || '/';
        if (req.method === 'POST' && sub === '/transform') {
          const body = await readJsonBody(req);
          const action = String(body.action || 'format');
          const parsed = JSON.parse(String(body.input || ''));
          if (action === 'format') {
            sendJson(res, 200, { ok: true, output: formatJson(parsed, { sortKeys: false }) });
            return;
          }
          if (action === 'sort') {
            sendJson(res, 200, { ok: true, output: formatJson(parsed, { sortKeys: true }) });
            return;
          }
          if (action === 'minify') {
            sendJson(res, 200, { ok: true, output: minifyJson(parsed) });
            return;
          }
          if (action === 'ts') {
            sendJson(res, 200, { ok: true, output: jsonToTypeScript(parsed, String(body.rootName || 'Root')) });
            return;
          }
          if (action === 'schema') {
            sendJson(res, 200, { ok: true, output: JSON.stringify(jsonToJsonSchema(parsed, String(body.rootName || 'Root')), null, 2) });
            return;
          }
          if (action === 'yaml') {
            sendJson(res, 200, { ok: true, output: jsonToYaml(parsed) });
            return;
          }
          if (action === 'query') {
            const matches = queryJsonPath(parsed, String(body.path || '$'));
            sendJson(res, 200, { ok: true, count: matches.length, output: JSON.stringify(matches, null, 2) });
            return;
          }
          sendJson(res, 400, { ok: false, error: `Unsupported action: ${action}` });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'json-schema-lab: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'json-fmt',
      description: 'Pretty-print and validate a JSON string offline (zero tokens)',
      input: { hint: '<json>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '').trim();
        if (!raw) return { kind: 'error', text: 'Usage: /json-fmt {"a":1}' };
        try {
          return { kind: 'success', text: formatJson(raw, { sortKeys: true }) };
        } catch (err) {
          return { kind: 'error', text: `Invalid JSON: ${err.message}` };
        }
      },
    }), 'json-schema-lab: /json-fmt');

    cmdCtx.effect(() => commands.register({
      name: 'json-ts',
      description: 'Infer TypeScript interfaces from a JSON payload offline (zero tokens)',
      input: { hint: '<json>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '').trim();
        if (!raw) return { kind: 'error', text: 'Usage: /json-ts {"id":1,"name":"demo"}' };
        try {
          return { kind: 'success', text: jsonToTypeScript(JSON.parse(raw), 'Payload') };
        } catch (err) {
          return { kind: 'error', text: `JSON->TS error: ${err.message}` };
        }
      },
    }), 'json-schema-lab: /json-ts');

    cmdCtx.effect(() => commands.register({
      name: 'json-path',
      description: 'Run a JSONPath query offline: /json-path $.items[*].name {"items":[...]}',
      input: { hint: '<$.path> <json>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '').trim();
        const sp = raw.indexOf(' ');
        if (sp < 0) return { kind: 'error', text: 'Usage: /json-path $.items[*].id {"items":[{"id":1}]}' };
        const expr = raw.slice(0, sp).trim();
        const jsonStr = raw.slice(sp + 1).trim();
        try {
          const matches = queryJsonPath(JSON.parse(jsonStr), expr);
          return { kind: 'success', text: `Matches (${matches.length}):\n${JSON.stringify(matches, null, 2)}` };
        } catch (err) {
          return { kind: 'error', text: `JSONPath error: ${err.message}` };
        }
      },
    }), 'json-schema-lab: /json-path');
  });
}

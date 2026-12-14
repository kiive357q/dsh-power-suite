import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { buildEndpointSnippets, parseOpenApiSpec } from '../src/openapi-core.mjs';
import { apply } from '../src/index.mjs';

test('OpenAPI parser extracts endpoints & generates cURL/fetch snippets accurately', () => {
  const spec = {
    openapi: '3.0.3',
    info: { title: 'Demo API', version: '1.0.0' },
    servers: [{ url: 'http://127.0.0.1:4000/' }],
    paths: {
      '/items': {
        get: { summary: 'List items', responses: { '200': {} } },
        post: { summary: 'Create item', requestBody: { content: { 'application/json': {} } }, responses: { '201': {} } },
      },
    },
  };
  const p = parseOpenApiSpec(spec);
  assert.equal(p.endpointCount, 2);
  assert.equal(p.baseUrl, 'http://127.0.0.1:4000');

  const postEp = p.endpoints.find((e) => e.method === 'POST');
  const snips = buildEndpointSnippets(postEp, p.baseUrl);
  assert.ok(snips.curl.includes('curl -X POST'));
  assert.ok(snips.fetch.includes('application/json'));
});

test('host plugin serves /openapi-api/read and /openapi-list command', async () => {
  await mkdir('.cache', { recursive: true });
  const dir = await mkdtemp(resolve('.cache/oae-test-'));
  const file = join(dir, 'openapi.json');
  await writeFile(file, JSON.stringify({
    openapi: '3.0.0',
    info: { title: 'Local Svc', version: '2.0' },
    paths: { '/health': { get: { summary: 'Health check' } } },
  }), 'utf8');

  let route;
  const cmds = new Map();
  const ctx = {
    webServer: { register: (r) => { route = r; return () => {}; } },
    effect: (fn) => fn(),
    inject: (_deps, fn) => fn({
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
      effect: (f) => f(),
    }),
  };
  await apply(ctx);

  const cmd = await cmds.get('openapi-list').handler({ rawInput: file });
  assert.equal(cmd.kind, 'success');
  assert.ok(cmd.text.includes('/health'));

  let status, body;
  await route.handler(
    { method: 'GET', url: `/openapi-api/read?file=${encodeURIComponent(file)}` },
    { writeHead: (c) => { status = c; }, end: (v) => { body = JSON.parse(v); } },
  );
  assert.equal(status, 200);
  assert.equal(body.endpointCount, 1);
});

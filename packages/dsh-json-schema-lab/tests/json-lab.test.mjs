import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import {
  formatJson,
  jsonToJsonSchema,
  jsonToTypeScript,
  jsonToYaml,
  minifyJson,
  queryJsonPath,
} from '../src/json-core.mjs';
import { apply } from '../src/index.mjs';

test('JSON formatter, JSONPath, TypeScript interface, JSON Schema & YAML work accurately', () => {
  const sample = {
    b: 2,
    a: 1,
    users: [
      { id: 1, name: 'Alice', role: 'admin' },
      { id: 2, name: 'Bob' },
    ],
  };

  const sorted = formatJson(sample, { sortKeys: true });
  assert.ok(sorted.indexOf('"a"') < sorted.indexOf('"b"'));
  assert.equal(minifyJson({ x: 1, y: 2 }), '{"x":1,"y":2}');

  assert.deepEqual(queryJsonPath(sample, '$.users[*].name'), ['Alice', 'Bob']);
  assert.deepEqual(queryJsonPath(sample, '$.users[-1].id'), [2]);
  assert.deepEqual(queryJsonPath(sample, '$..id'), [1, 2]);
  assert.throws(() => queryJsonPath(sample, 'users.id'));

  const ts = jsonToTypeScript(sample, 'ApiResp');
  assert.ok(ts.includes('export interface ApiResp'));
  assert.ok(ts.includes('role?: string;'));

  const schema = jsonToJsonSchema(sample, 'ApiResp');
  assert.equal(schema.type, 'object');
  assert.equal(schema.properties.users.type, 'array');

  const yaml = jsonToYaml(sample);
  assert.ok(yaml.includes('users:'));
  assert.ok(yaml.includes('name: Alice'));
});

test('host plugin serves /json-lab-api/transform and /json-fmt, /json-ts, /json-path commands', async () => {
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

  const fmt = await cmds.get('json-fmt').handler({ rawInput: '{"z":1,"a":2}' });
  assert.equal(fmt.kind, 'success');
  assert.ok(fmt.text.indexOf('"a"') < fmt.text.indexOf('"z"'));

  const ts = await cmds.get('json-ts').handler({ rawInput: '{"ok":true,"count":3}' });
  assert.equal(ts.kind, 'success');
  assert.ok(ts.text.includes('ok: boolean;'));

  const jp = await cmds.get('json-path').handler({ rawInput: '$.items[*].k {"items":[{"k":"v1"},{"k":"v2"}]}' });
  assert.equal(jp.kind, 'success');
  assert.ok(jp.text.includes('"v2"'));

  let status, body;
  const req = Readable.from([Buffer.from(JSON.stringify({ action: 'yaml', input: '{"hello":"world","n":42}' }))]);
  req.method = 'POST';
  req.url = '/json-lab-api/transform';
  await route.handler(req, { writeHead: (c) => { status = c; }, end: (v) => { body = JSON.parse(v); } });
  assert.equal(status, 200);
  assert.ok(body.output.includes('hello: world'));
});

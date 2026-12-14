import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { jsonToToml, parseToml } from '../src/toml-core.mjs';
import { apply } from '../src/index.mjs';

test('TOML parser & serializer handle nested tables, multi-line arrays, inline tables, and array-of-tables', () => {
  const sample = `
[project]
name = "demo"
port = 4000
enabled = true
deps = [
  "fastapi",
  "httpx"
]
meta = { author = "dev", active = true }

[[nodes]]
name = "gpu1"
vram = 24
`;
  const obj = parseToml(sample);
  assert.equal(obj.project.name, 'demo');
  assert.equal(obj.project.port, 4000);
  assert.equal(obj.project.enabled, true);
  assert.deepEqual(obj.project.deps, ['fastapi', 'httpx']);
  assert.equal(obj.project.meta.author, 'dev');
  assert.equal(obj.nodes[0].vram, 24);

  const back = jsonToToml(obj);
  assert.ok(back.includes('[project]'));
  assert.ok(back.includes('[[nodes]]'));
});

test('host plugin serves /toml-lab-api/read and /toml-json command', async () => {
  await mkdir('.cache', { recursive: true });
  const dir = await mkdtemp(resolve('.cache/toml-test-'));
  const file = join(dir, 'pyproject.toml');
  await writeFile(file, '[project]\nname = "sample"\nversion = "1.2.3"\n', 'utf8');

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

  const cmd = await cmds.get('toml-json').handler({ rawInput: file });
  assert.equal(cmd.kind, 'success');
  assert.ok(cmd.text.includes('"version": "1.2.3"'));

  let status, body;
  await route.handler(
    { method: 'GET', url: `/toml-lab-api/read?file=${encodeURIComponent(file)}` },
    { writeHead: (c) => { status = c; }, end: (v) => { body = JSON.parse(v); } },
  );
  assert.equal(status, 200);
  assert.equal(body.parsed.project.name, 'sample');
});

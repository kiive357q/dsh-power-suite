import test from 'node:test';
import assert from 'node:assert/strict';
import { generateClientCode, parseCurlCommand } from '../src/curl-core.mjs';
import { apply } from '../src/index.mjs';

test('parseCurlCommand handles multiline continuations, JSON bodies & emits JS/Python/Go/PowerShell', () => {
  const cmd = `curl -X POST https://api.test/v1/items \\\n -H "X-Trace: 1" --json '{"id":7}'`;
  const p = parseCurlCommand(cmd);
  assert.equal(p.method, 'POST');
  assert.equal(p.url, 'https://api.test/v1/items');
  assert.equal(p.headers['X-Trace'], '1');
  assert.deepEqual(p.jsonBody, { id: 7 });

  assert.match(generateClientCode(p, 'fetch'), /await fetch/);
  assert.match(generateClientCode(p, 'python'), /httpx\.request/);
  assert.match(generateClientCode(p, 'go'), /http\.NewRequest/);
  assert.match(generateClientCode(p, 'powershell'), /Invoke-RestMethod/);
});

test('host plugin serves /curl-fetch and /curl-py slash commands', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const f = await cmds.get('curl-fetch').handler({ rawInput: 'curl https://example.com/health' });
  assert.equal(f.kind, 'success');
  assert.match(f.text, /fetch\("https:\/\/example\.com\/health"/);

  const py = await cmds.get('curl-py').handler({ rawInput: 'curl -X DELETE https://example.com/item/1' });
  assert.equal(py.kind, 'success');
  assert.match(py.text, /"DELETE"/);
});

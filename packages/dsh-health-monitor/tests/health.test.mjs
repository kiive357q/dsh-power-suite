import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { Readable } from 'node:stream';
import { mkdir, mkdtemp } from 'node:fs/promises';
import { resolve } from 'node:path';
import { probeEndpoint, validateProbeUrl } from '../src/prober.mjs';
import { apply } from '../src/index.mjs';

test('prober blocks cloud metadata SSRF and measures live HTTP status & latency accurately', async () => {
  assert.throws(() => validateProbeUrl('http://169.254.169.254/latest/meta-data/'));
  assert.throws(() => validateProbeUrl('file:///etc/hosts'));

  const srv = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end('{"ok":true}');
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  try {
    const up = await probeEndpoint({ name: 'Test Svc', url: `http://127.0.0.1:${port}/health` });
    assert.equal(up.online, true);
    assert.equal(up.status, 200);
    assert.ok(up.latencyMs >= 0);
  } finally {
    srv.close();
  }
});

test('host plugin serves /health-monitor-api CRUD + /probe & /services-health commands', async () => {
  await mkdir('.cache', { recursive: true });
  const home = await mkdtemp(resolve('.cache/hmon-test-'));
  const prev = process.env.DSH_HOME;
  process.env.DSH_HOME = home;

  const srv = http.createServer((_req, res) => {
    res.writeHead(200);
    res.end('ok');
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;

  try {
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

    const pCmd = await cmds.get('probe').handler({ rawInput: `http://127.0.0.1:${port}/ok` });
    assert.equal(pCmd.kind, 'success');
    assert.ok(pCmd.text.includes('UP 200'));

    let st, body;
    const req = Readable.from([Buffer.from(JSON.stringify({ name: 'Local Test', url: `http://127.0.0.1:${port}/ok` }))]);
    req.method = 'POST';
    req.url = '/health-monitor-api/targets';
    await route.handler(req, { writeHead: (c) => { st = c; }, end: (v) => { body = JSON.parse(v); } });
    assert.equal(st, 200);
    assert.equal(body.target.id, 'local-test');

    const svcCmd = await cmds.get('services-health').handler();
    assert.equal(svcCmd.kind, 'success');
    assert.ok(svcCmd.text.includes('Local Test'));
  } finally {
    srv.close();
    if (prev === undefined) delete process.env.DSH_HOME;
    else process.env.DSH_HOME = prev;
  }
});

import { Context } from '@deepseek-ai/cordis';
import WebServer from '@deepseek-ai/dsh-host-webserver';
import Commands from '@deepseek-ai/dsh-commands';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout as pause } from 'node:timers/promises';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';

const { plugins } = JSON.parse(readFileSync('CATALOG.json'));
const ctx = new Context();
const events = [];
const agent = {
  ctx,
  session: {
    append(type) {
      events.push(type);
    },
  },
};
const rows = JSON.parse(readFileSync('archives.json'));
try {
  ctx.plugin(WebServer, { host: '127.0.0.1', port: 0 });
  ctx.plugin(Commands);
  for (let i = 0; i < 200 && !ctx.webServer?.listenedPort; i++) await pause(10);
  const web = ctx.webServer;
  const origin = web.getOrigin();
  assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
  // Gate the ephemeral listener before loading any package.
  const key = randomUUID();
  const listeners = web.server.listeners('request');
  web.server.removeAllListeners('request');
  web.server.on('request', (req, res) => {
    if (
      req.headers['x-test'] !== key ||
      req.method !== 'GET' ||
      !req.url.startsWith('/sre-calc-api/')
    ) {
      res.writeHead(403).end();
      return;
    }
    for (const listener of listeners) listener.call(web.server, req, res);
  });
  for (const [i, p] of plugins.entries()) {
    const start = performance.now();
    const mod = await import(
      pathToFileURL(
        resolve('dsh/profiles/matrix/node_modules', p.name, 'lib/index.js'),
      )
    );
    assert.equal(mod.name, p.cordisId);
    ctx.plugin(mod);
    await pause(0);
    rows[i].ms = +(performance.now() - start).toFixed(2);
  }
  await pause(100);
  const names = ctx.commands.list(agent).map((c) => '/' + c.name);
  for (const [i, p] of plugins.entries()) {
    const missing = [
      ...p.commands.filter((c) => !names.includes(c)),
      ...p.httpRoutes.filter((r) => !web.prefixes.has(r)),
    ];
    Object.assign(rows[i], { missing, load: !missing.length });
  }
  writeFileSync('results.json', JSON.stringify(rows));
  assert.equal(names.length, 127);
  assert.equal(web.prefixes.size, 77);
  const command = async (line) =>
    (await ctx.commands.execute(agent, line, [], AbortSignal.timeout(2000)))
      .result;
  assert.match((await command('/sla 99.95')).text, /Requests: 500\b/);
  assert.equal((await command('/sla 101')).kind, 'error');
  assert.deepEqual(events, [
    'command/run',
    'command/done',
    'command/run',
    'command/done',
  ]);
  const request = (path, token = key) =>
    fetch(origin + '/sre-calc-api/' + path, {
      headers: { 'x-test': token },
      redirect: 'error',
      signal: AbortSignal.timeout(2000),
    });
  assert.equal((await request('sla', '')).status, 403);
  const res = await request('sla?pct=99.95');
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.equal((await res.json()).failedPerMillionReq, 500);
  assert.equal((await request('sla?pct=101')).status, 400);
  assert.equal((await request('unknown')).status, 404);
} finally {
  await ctx.fiber.dispose();
}

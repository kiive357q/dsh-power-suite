import test from 'node:test';
import assert from 'node:assert/strict';
import { generateCaddyfile, generateNginxConfig } from '../src/proxy-core.mjs';
import { apply } from '../src/index.mjs';

test('Nginx and Caddy generators emit SSE streaming, WebSocket & security headers cleanly', () => {
  const ng = generateNginxConfig({ domain: 'ai.test', upstream: 'http://127.0.0.1:4000', sseStreaming: true, websocket: true, tls: true });
  assert.match(ng, /proxy_buffering off;/);
  assert.match(ng, /Upgrade \$http_upgrade;/);
  assert.match(ng, /Strict-Transport-Security/);

  const cd = generateCaddyfile({ domain: 'ai.test', upstream: 'http://127.0.0.1:4000', sseStreaming: true });
  assert.match(cd, /reverse_proxy 127\.0\.0\.1:4000/);
  assert.match(cd, /flush_interval -1/);
});

test('host plugin serves /nginx-proxy and /caddy-proxy slash commands', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const n = await cmds.get('nginx-proxy').handler({ rawInput: 'app.dev http://127.0.0.1:8000' });
  assert.equal(n.kind, 'success');
  assert.match(n.text, /server_name app\.dev;/);

  const c = await cmds.get('caddy-proxy').handler({ rawInput: 'app.dev 127.0.0.1:8000' });
  assert.equal(c.kind, 'success');
  assert.match(c.text, /app\.dev \{/);
});

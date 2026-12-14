import test from 'node:test';
import assert from 'node:assert/strict';
import { auditSecurityHeaders, buildCorsHeaders, lookupHttpStatus } from '../src/http-core.mjs';
import { apply } from '../src/index.mjs';

test('HTTP status lookup, security header audit & CORS spec conflict validator work accurately', () => {
  const r429 = lookupHttpStatus('429');
  assert.equal(r429.length, 1);
  assert.equal(r429[0].retryable, true);

  const audit = auditSecurityHeaders(
    'HTTP/2 200\nStrict-Transport-Security: max-age=31536000\nX-Content-Type-Options: nosniff\nServer: nginx',
  );
  assert.equal(audit.score, 30);
  assert.equal(audit.leaks.length, 1);
  assert.equal(audit.grade, 'D');

  const badCors = buildCorsHeaders({ origin: '*', credentials: true });
  assert.equal(badCors.warnings.length, 1);
  const goodCors = buildCorsHeaders({ origin: 'https://a.test', credentials: true });
  assert.equal(goodCors.warnings.length, 0);
  assert.match(goodCors.text, /Vary: Origin/);
});

test('host plugin serves /http-code and /cors-gen slash commands', async () => {
  const cmds = new Map();
  const ctx = {
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  };
  await apply(ctx);

  const c1 = await cmds.get('http-code').handler({ rawInput: '308' });
  assert.equal(c1.kind, 'success');
  assert.match(c1.text, /Permanent Redirect/);

  const c2 = await cmds.get('cors-gen').handler({ rawInput: 'https://demo.local GET,PUT' });
  assert.equal(c2.kind, 'success');
  assert.match(c2.text, /Access-Control-Allow-Methods: GET, PUT/);
});

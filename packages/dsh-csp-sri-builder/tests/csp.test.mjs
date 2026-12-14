import test from 'node:test';
import assert from 'node:assert/strict';
import { auditCspPolicy, computeSriHashes } from '../src/csp-core.mjs';
import { apply } from '../src/index.mjs';

test('auditCspPolicy flags unsafe-inline/unsafe-eval and computeSriHashes produces RFC sha384 digests', async () => {
  const bad = auditCspPolicy("script-src 'self' 'unsafe-inline' 'unsafe-eval' *");
  const rules = new Set(bad.findings.map((f) => f.rule));
  assert.ok(rules.has('CSP_UNSAFE_INLINE'));
  assert.ok(rules.has('CSP_UNSAFE_EVAL'));
  assert.ok(rules.has('CSP_WILDCARD_SCRIPT'));

  const ok = auditCspPolicy("default-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'");
  assert.equal(ok.score, 100);

  const sri = await computeSriHashes("alert('Hello, world.');");
  assert.equal(sri.sha384, 'sha384-H8BRh8j48O9oYatfu5AZzq6A9RINhZO5H16dQZngK7T62em8MUt1FLm52t+eX6xO');
});

test('host plugin serves /sri and /csp-audit slash commands', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const s = await cmds.get('sri').handler({ rawInput: "alert('Hello, world.');" });
  assert.equal(s.kind, 'success');
  assert.match(s.text, /sha384-H8BRh8j48O9oYatfu5AZzq6A9RINhZO5H16dQZngK7T62em8MUt1FLm52t\+eX6xO/);

  const c = await cmds.get('csp-audit').handler({ rawInput: "default-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'" });
  assert.equal(c.kind, 'success');
  assert.match(c.text, /100\/100/);
});

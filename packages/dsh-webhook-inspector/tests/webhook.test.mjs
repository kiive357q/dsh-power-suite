import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { Readable } from 'node:stream';
import { buildReplayCurl, maskHeaders, sanitizeChannel } from '../src/webhook-core.mjs';
import { apply, verifyHmacSha256 } from '../src/index.mjs';

test('channel sanitization, header redaction, cURL builder, and HMAC-SHA256 verification work cleanly', () => {
  assert.equal(sanitizeChannel('Stripe / Prod!'), 'stripe-prod');
  const masked = maskHeaders({ Authorization: 'Bearer secret123', 'X-GitHub-Event': 'push' });
  assert.equal(masked.authorization, '***REDACTED***');
  assert.equal(masked['x-github-event'], 'push');

  const payload = '{"action":"opened"}';
  const sig = 'sha256=' + createHmac('sha256', 'my-secret').update(payload).digest('hex');
  assert.equal(verifyHmacSha256(payload, 'my-secret', sig).valid, true);
  assert.equal(verifyHmacSha256(payload, 'wrong-secret', sig).valid, false);

  const curl = buildReplayCurl({ method: 'POST', headers: { 'content-type': 'application/json', 'x-event': 'push' }, rawBody: payload });
  assert.ok(curl.includes('curl -X POST'));
  assert.ok(curl.includes('x-event: push'));
});

test('host plugin captures webhooks on /webhook-inbox, serves management API & /webhook-* commands', async () => {
  const routes = new Map();
  const cmds = new Map();
  const ctx = {
    webServer: { register: (r) => { routes.set(r.path, r); return () => {}; } },
    effect: (fn) => fn(),
    inject: (_deps, fn) => fn({
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
      effect: (f) => f(),
    }),
  };
  await apply(ctx);

  const callRoute = async (prefix, method, url, rawBody, headers = {}) => {
    const req = rawBody ? Readable.from([Buffer.from(rawBody)]) : Readable.from([]);
    req.method = method;
    req.url = url;
    req.headers = headers;
    let status, body;
    await routes.get(prefix).handler(req, { writeHead: (c) => { status = c; }, end: (v) => { body = JSON.parse(v); } });
    return { status, body };
  };

  // Capture a webhook with sensitive Authorization header
  const cap = await callRoute(
    '/webhook-inbox',
    'POST',
    '/webhook-inbox/github?repo=demo',
    '{"ref":"refs/heads/main"}',
    { 'content-type': 'application/json', authorization: 'Bearer topsecret', 'x-github-event': 'push' },
  );
  assert.equal(cap.status, 200);
  assert.equal(cap.body.channel, 'github');

  // List captured events & ensure Authorization is masked
  const ev = await callRoute('/webhook-inspector-api', 'GET', '/webhook-inspector-api/events?channel=github');
  assert.equal(ev.status, 200);
  assert.equal(ev.body.count, 1);
  assert.equal(ev.body.events[0].headers.authorization, '***REDACTED***');
  assert.equal(ev.body.events[0].parsedJson.ref, 'refs/heads/main');

  // Slash commands
  const urlCmd = await cmds.get('webhook-url').handler({ rawInput: 'stripe' });
  assert.equal(urlCmd.kind, 'success');
  assert.ok(urlCmd.text.includes('/webhook-inbox/stripe'));

  const recCmd = await cmds.get('webhook-recent').handler({ rawInput: 'github' });
  assert.equal(recCmd.kind, 'success');
  assert.ok(recCmd.text.includes('/webhook-inbox/github'));
});

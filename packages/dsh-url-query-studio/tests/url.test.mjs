import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanTrackingUrl, parseUrlBreakdown } from '../src/url-core.mjs';
import { apply } from '../src/index.mjs';

test('URL parser identifies trackers, IDN punycode & embedded creds and strips trackers cleanly', () => {
  const sample = 'https://user:pass@xn--pple-43d.com/p?b=2&utm_medium=email&fbclid=abc&a=1';
  const parsed = parseUrlBreakdown(sample);
  assert.equal(parsed.trackerCount, 2);
  assert.equal(parsed.warnings.length, 2);

  const clean = cleanTrackingUrl('https://example.com/docs?b=2&utm_source=x&gclid=y&a=1', { sortParams: true });
  assert.equal(clean.removedCount, 2);
  assert.equal(clean.cleanUrl, 'https://example.com/docs?a=1&b=2');
});

test('host plugin serves /url-parse and /url-clean slash commands', async () => {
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

  const p = await cmds.get('url-parse').handler({ rawInput: 'https://demo.org/path?utm_source=ad&id=7' });
  assert.equal(p.kind, 'success');
  assert.match(p.text, /\[TRACKER\]/);

  const c = await cmds.get('url-clean').handler({ rawInput: 'https://demo.org/path?utm_source=ad&id=7' });
  assert.equal(c.kind, 'success');
  assert.match(c.text, /https:\/\/demo\.org\/path\?id=7/);
});

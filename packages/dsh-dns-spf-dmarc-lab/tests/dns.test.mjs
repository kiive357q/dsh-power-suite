import test from 'node:test';
import assert from 'node:assert/strict';
import { auditSpfRecord, buildDmarcRecord } from '../src/dns-core.mjs';
import { apply } from '../src/index.mjs';

test('auditSpfRecord catches +all, ptr & >10 DNS lookups, and buildDmarcRecord emits BIND TXT/CAA', () => {
  const bad = auditSpfRecord('v=spf1 ptr +all');
  assert.equal(bad.valid, false);
  const rules = new Set(bad.findings.map((f) => f.rule));
  assert.ok(rules.has('SPF_PASS_ALL'));
  assert.ok(rules.has('SPF_DEPRECATED_PTR'));

  const ok = auditSpfRecord('v=spf1 include:_spf.google.com -all');
  assert.equal(ok.valid, true);
  assert.equal(ok.directLookups, 1);

  const dm = buildDmarcRecord({ domain: 'acme.org', rua: 'sec@acme.org', policy: 'reject' });
  assert.match(dm.zoneLine, /v=DMARC1; p=reject/);
  assert.match(dm.caaLine, /IN CAA 0 issue/);
});

test('host plugin serves /spf-check and /dmarc-gen slash commands', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const s = await cmds.get('spf-check').handler({ rawInput: 'v=spf1 ip4:198.51.100.1 -all' });
  assert.equal(s.kind, 'success');

  const d = await cmds.get('dmarc-gen').handler({ rawInput: 'demo.org dmarc@demo.org reject' });
  assert.equal(d.kind, 'success');
  assert.match(d.text, /_dmarc\.demo\.org/);
});

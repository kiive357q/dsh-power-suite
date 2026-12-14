import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateCidr, parseChmod } from '../src/netperm-core.mjs';
import { apply } from '../src/index.mjs';

test('IPv4 CIDR math and Unix chmod conversions produce exact standard results', () => {
  const c = calculateCidr('192.168.10.55/24', '192.168.10.200');
  assert.equal(c.network, '192.168.10.0');
  assert.equal(c.broadcast, '192.168.10.255');
  assert.equal(c.netmask, '255.255.255.0');
  assert.equal(c.usableHosts, 254);
  assert.equal(c.containsTestIp, true);

  const out = calculateCidr('10.0.0.0/8', '192.168.1.1');
  assert.equal(out.containsTestIp, false);

  const p1 = parseChmod('755');
  assert.equal(p1.symbolic, 'rwxr-xr-x');
  const p2 = parseChmod('rw-------');
  assert.equal(p2.octal, '600');
});

test('host plugin serves /netperm-api and /cidr, /chmod commands', async () => {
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

  const cCmd = await cmds.get('cidr').handler({ rawInput: '172.16.0.0/16 172.16.5.9' });
  assert.equal(cCmd.kind, 'success');
  assert.ok(cCmd.text.includes('Contains 172.16.5.9: YES'));

  const mCmd = await cmds.get('chmod').handler({ rawInput: '644' });
  assert.equal(mCmd.kind, 'success');
  assert.ok(mCmd.text.includes('rw-r--r--'));

  let status, body;
  await route.handler(
    { method: 'GET', url: '/netperm-api/chmod?mode=700' },
    { writeHead: (c) => { status = c; }, end: (v) => { body = JSON.parse(v); } },
  );
  assert.equal(status, 200);
  assert.equal(body.symbolic, 'rwx------');
});

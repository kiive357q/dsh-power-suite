import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFirewallRules, searchPorts } from '../src/ports-core.mjs';
import { apply } from '../src/index.mjs';

test('searchPorts finds AI/DB ports and buildFirewallRules emits UFW + PowerShell commands', () => {
  const ollama = searchPorts('11434');
  assert.equal(ollama.length, 1);
  assert.match(ollama[0].service, /Ollama/);

  const fw = buildFirewallRules(8000, { proto: 'tcp', sourceCidr: '192.168.1.0/24' });
  assert.match(fw.ufw, /192\.168\.1\.0\/24/);
  assert.match(fw.powershell, /New-NetFirewallRule/);
});

test('host plugin serves /port-info and /fw-rule slash commands', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const p = await cmds.get('port-info').handler({ rawInput: 'qdrant' });
  assert.equal(p.kind, 'success');
  assert.match(p.text, /:6333/);

  const f = await cmds.get('fw-rule').handler({ rawInput: '5432 tcp' });
  assert.equal(f.kind, 'success');
  assert.match(f.text, /5432/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { auditSshConfig, buildSshTunnelCmd } from '../src/ssh-core.mjs';
import { apply } from '../src/index.mjs';

test('auditSshConfig flags StrictHostKeyChecking no, wildcard ForwardAgent & duplicate aliases', () => {
  const sample = `Host *
  ForwardAgent yes
Host dev
  StrictHostKeyChecking no
Host dev
  User root`;
  const r = auditSshConfig(sample);
  const rules = new Set(r.findings.map((f) => f.rule));
  assert.ok(rules.has('SSH_WILDCARD_AGENT_FWD'));
  assert.ok(rules.has('SSH_NO_HOST_VERIFY'));
  assert.ok(rules.has('SSH_DUP_HOST'));

  const cmd = buildSshTunnelCmd({ localPort: 15432, target: '127.0.0.1:5432', jumpHost: 'bastion' });
  assert.match(cmd, /-L 127\.0\.0\.1:15432:127\.0\.0\.1:5432 bastion/);
});

test('host plugin serves /ssh-audit and /ssh-tunnel slash commands', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const dir = await mkdtemp(join(tmpdir(), 'dsh-ssh-'));
  try {
    const f = join(dir, 'config');
    await writeFile(f, 'Host prod\n  User deploy\n  StrictHostKeyChecking yes\n');
    const a = await cmds.get('ssh-audit').handler({ rawInput: f });
    assert.equal(a.kind, 'success');
    assert.match(a.text, /100\/100/);

    const t = await cmds.get('ssh-tunnel').handler({ rawInput: '8080 127.0.0.1:80 jump' });
    assert.equal(t.kind, 'success');
    assert.match(t.text, /ssh -N/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

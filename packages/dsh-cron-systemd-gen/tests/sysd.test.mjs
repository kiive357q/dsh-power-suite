import test from 'node:test';
import assert from 'node:assert/strict';
import { generateSystemdBundle, generateWindowsTask } from '../src/systemd-core.mjs';
import { apply } from '../src/index.mjs';

test('systemd & Windows Task generators emit hardened service/timer and Register-ScheduledTask', () => {
  const b = generateSystemdBundle({
    name: 'backup-job',
    execStart: '/usr/local/bin/backup.sh',
    timerOnCalendar: '*-*-* 02:00:00',
    hardened: true,
  });
  assert.match(b.service, /Type=oneshot/);
  assert.match(b.service, /NoNewPrivileges=true/);
  assert.match(b.timer, /OnCalendar=\*-\*-\* 02:00:00/);
  assert.match(b.installCmd, /backup-job\.timer/);

  const ps = generateWindowsTask({ name: 'Gateway', execStart: 'python.exe gateway.py', trigger: 'AtLogon' });
  assert.match(ps, /Register-ScheduledTask/);
  assert.match(ps, /-AtLogOn/);
});

test('host plugin serves /systemd-gen slash command', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const out = await cmds.get('systemd-gen').handler({ rawInput: 'worker /usr/bin/node /srv/worker.js' });
  assert.equal(out.kind, 'success');
  assert.match(out.text, /ProtectSystem=strict/);
  assert.match(out.text, /worker\.service/);
});

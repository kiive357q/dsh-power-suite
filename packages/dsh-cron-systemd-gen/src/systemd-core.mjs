// Offline hardened systemd .service/.timer & Windows Task Scheduler generator

function sanitizeName(raw) {
  return String(raw || 'my-service').trim().replace(/[^A-Za-z0-9_.-]/g, '-') || 'my-service';
}

export function generateSystemdBundle({
  name = 'my-api',
  description = 'Managed background service',
  execStart = '/usr/bin/node /opt/app/server.js',
  workingDirectory = '/opt/app',
  user = 'appuser',
  restart = 'on-failure',
  memoryMax = '512M',
  hardened = true,
  timerOnCalendar = '',
} = {}) {
  const unitName = sanitizeName(name);
  const isTimer = Boolean(String(timerOnCalendar || '').trim());

  const serviceLines = [
    '[Unit]',
    `Description=${description}`,
    'After=network-online.target',
    'Wants=network-online.target',
    '',
    '[Service]',
    `Type=${isTimer ? 'oneshot' : 'simple'}`,
    `User=${user || 'nobody'}`,
    `WorkingDirectory=${workingDirectory || '/opt/app'}`,
    `ExecStart=${execStart}`,
  ];

  if (!isTimer) {
    serviceLines.push(`Restart=${restart || 'on-failure'}`, 'RestartSec=5');
  }
  if (memoryMax) serviceLines.push(`MemoryMax=${memoryMax}`);
  if (hardened) {
    serviceLines.push(
      'NoNewPrivileges=true',
      'PrivateTmp=true',
      'ProtectSystem=strict',
      'ProtectHome=read-only',
      `ReadWritePaths=${workingDirectory || '/opt/app'}`,
    );
  }
  serviceLines.push('', '[Install]', 'WantedBy=multi-user.target');

  const timerLines = isTimer
    ? [
        '[Unit]',
        `Description=Timer for ${unitName}`,
        '',
        '[Timer]',
        `OnCalendar=${timerOnCalendar.trim()}`,
        'Persistent=true',
        'RandomizedDelaySec=30s',
        '',
        '[Install]',
        'WantedBy=timers.target',
      ]
    : [];

  const installCmd = isTimer
    ? `sudo systemctl daemon-reload && sudo systemctl enable --now ${unitName}.timer`
    : `sudo systemctl daemon-reload && sudo systemctl enable --now ${unitName}.service`;

  return {
    unitName,
    service: serviceLines.join('\n'),
    timer: timerLines.join('\n'),
    installCmd,
  };
}

export function generateWindowsTask({
  name = 'MyBackgroundTask',
  execStart = 'node.exe server.js',
  workingDirectory = 'C:\\Apps\\my-api',
  trigger = 'AtLogon',
} = {}) {
  const taskName = sanitizeName(name);
  const parts = String(execStart || 'node.exe').trim().split(/\s+/);
  const exe = parts[0];
  const args = parts.slice(1).join(' ');
  const trigExpr = trigger === 'Daily'
    ? 'New-ScheduledTaskTrigger -Daily -At 03:00'
    : trigger === 'Startup'
      ? 'New-ScheduledTaskTrigger -AtStartup'
      : 'New-ScheduledTaskTrigger -AtLogOn';

  const actionArgs = [`-Execute ${JSON.stringify(exe)}`];
  if (args) actionArgs.push(`-Argument ${JSON.stringify(args)}`);
  if (workingDirectory) actionArgs.push(`-WorkingDirectory ${JSON.stringify(workingDirectory)}`);

  return [
    `$action = New-ScheduledTaskAction ${actionArgs.join(' ')}`,
    `$trigger = ${trigExpr}`,
    '$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)',
    `Register-ScheduledTask -TaskName ${JSON.stringify(taskName)} -Action $action -Trigger $trigger -Settings $settings -Force`,
  ].join('\n');
}

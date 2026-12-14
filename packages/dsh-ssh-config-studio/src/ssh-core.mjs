// Offline OpenSSH config parser, security auditor & tunnel command builder

export function auditSshConfig(rawText) {
  const lines = String(rawText ?? '').split(/\r?\n/);
  const hosts = [];
  const findings = [];
  const seenAliases = new Set();
  let cur = null;

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const m = /^([A-Za-z0-9_-]+)(?:\s+|\s*=\s*)(.+)$/.exec(trimmed);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const val = m[2].replace(/\s+#.*$/, '').trim();
    const lineNo = i + 1;

    if (key === 'host') {
      const aliases = val.split(/\s+/).filter(Boolean);
      for (const a of aliases) {
        if (a !== '*' && seenAliases.has(a)) {
          findings.push({ severity: 'warn', rule: 'SSH_DUP_HOST', line: lineNo, message: `Duplicate Host alias "${a}".` });
        }
        seenAliases.add(a);
      }
      cur = { host: val, line: lineNo, options: {} };
      hosts.push(cur);
      continue;
    }

    if (!cur) {
      cur = { host: '(global)', line: lineNo, options: {} };
      hosts.push(cur);
    }
    cur.options[key] = val;

    if (key === 'stricthostkeychecking' && val.toLowerCase() === 'no') {
      findings.push({ severity: 'error', rule: 'SSH_NO_HOST_VERIFY', line: lineNo, message: `Host "${cur.host}" disables StrictHostKeyChecking (MITM risk; prefer "accept-new" or "yes").` });
    }
    if (key === 'forwardagent' && val.toLowerCase() === 'yes' && cur.host.includes('*')) {
      findings.push({ severity: 'error', rule: 'SSH_WILDCARD_AGENT_FWD', line: lineNo, message: `Wildcard Host "${cur.host}" enables ForwardAgent yes (agent hijacking risk).` });
    }
    if (key === 'passwordauthentication' && val.toLowerCase() === 'yes') {
      findings.push({ severity: 'warn', rule: 'SSH_PASSWORD_AUTH', line: lineNo, message: `Host "${cur.host}" enables PasswordAuthentication (prefer SSH keys).` });
    }
    if (key === 'user' && val.toLowerCase() === 'root') {
      findings.push({ severity: 'info', rule: 'SSH_ROOT_USER', line: lineNo, message: `Host "${cur.host}" connects directly as root.` });
    }
  }

  let score = 100;
  for (const f of findings) {
    if (f.severity === 'error') score -= 28;
    else if (f.severity === 'warn') score -= 12;
    else score -= 4;
  }
  return {
    score: Math.max(0, score),
    hostCount: hosts.length,
    hosts,
    findings,
  };
}

export function buildSshTunnelCmd({ localPort = 8080, target = '127.0.0.1:5432', jumpHost = 'bastion', bindAll = false } = {}) {
  const bind = bindAll ? '0.0.0.0' : '127.0.0.1';
  const port = Math.max(1, Math.min(65535, Number(localPort) || 8080));
  const cleanTarget = String(target || '127.0.0.1:5432').trim().replace(/\s+/g, '');
  const cleanJump = String(jumpHost || 'bastion').trim().replace(/\s+/g, '');
  return `ssh -N -o ExitOnForwardFailure=yes -o ServerAliveInterval=30 -L ${bind}:${port}:${cleanTarget} ${cleanJump}`;
}

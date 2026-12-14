// Offline MCP (mcpServers) JSON schema, Windows stdio & secret-leak validator

const SENSITIVE_KEY_RE = /(?:KEY|TOKEN|SECRET|PASSWORD|BEARER|PAT)$/i;

export function auditMcpConfig(rawJson) {
  const root = JSON.parse(String(rawJson ?? '{}'));
  const serversObj = root?.mcpServers && typeof root.mcpServers === 'object' ? root.mcpServers : root;
  const findings = [];
  const servers = [];
  const sanitizedServers = {};

  for (const [name, cfg] of Object.entries(serversObj || {})) {
    if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) {
      findings.push({ severity: 'error', rule: 'MCP_INVALID_ENTRY', server: name, message: `Server "${name}" must be an object.` });
      continue;
    }

    const hasCmd = typeof cfg.command === 'string' && cfg.command.trim() !== '';
    const hasUrl = typeof cfg.url === 'string' && cfg.url.trim() !== '';
    const transport = hasUrl ? 'http/sse' : hasCmd ? 'stdio' : 'invalid';

    if (!hasCmd && !hasUrl) {
      findings.push({ severity: 'error', rule: 'MCP_NO_TRANSPORT', server: name, message: `Server "${name}" must specify either "command" (stdio) or "url" (SSE/HTTP).` });
    }
    if (hasCmd && cfg.args !== undefined && !Array.isArray(cfg.args)) {
      findings.push({ severity: 'error', rule: 'MCP_ARGS_ARRAY', server: name, message: `Server "${name}": "args" must be an array of strings.` });
    }
    if (hasCmd && cfg.command === 'npx') {
      if (!Array.isArray(cfg.args) || !cfg.args.includes('-y')) {
        findings.push({ severity: 'warn', rule: 'MCP_NPX_NO_YES', server: name, message: `Server "${name}" uses npx without "-y" (may hang waiting for interactive install prompt).` });
      }
      findings.push({ severity: 'info', rule: 'MCP_WIN_NPX_HINT', server: name, message: `Server "${name}": on Windows stdio hosts, prefer "cmd" with ["/c", "npx", "-y", ...] if bare "npx" fails ENOENT.` });
    }

    const cleanCopy = { ...cfg };
    if (cfg.env && typeof cfg.env === 'object') {
      cleanCopy.env = {};
      for (const [ek, ev] of Object.entries(cfg.env)) {
        const sval = String(ev ?? '');
        const isPlaceholder = /^\$\{?[A-Z0-9_]+\}?$/.test(sval) || sval === '';
        if (!isPlaceholder && (SENSITIVE_KEY_RE.test(ek) || sval.length >= 24)) {
          findings.push({
            severity: 'error',
            rule: 'MCP_HARDCODED_SECRET',
            server: name,
            message: `Server "${name}" embeds a raw credential in env.${ek}; use "\${${ek}}" or host keychain.`,
          });
          cleanCopy.env[ek] = `\${${ek}}`;
        } else {
          cleanCopy.env[ek] = sval;
        }
      }
    }

    sanitizedServers[name] = cleanCopy;
    servers.push({ name, transport, command: cfg.command || null, url: cfg.url || null });
  }

  let score = 100;
  for (const f of findings) {
    if (f.severity === 'error') score -= 28;
    else if (f.severity === 'warn') score -= 12;
    else score -= 3;
  }
  return {
    score: Math.max(0, score),
    serverCount: servers.length,
    servers,
    findings,
    sanitizedJson: JSON.stringify({ mcpServers: sanitizedServers }, null, 2),
  };
}

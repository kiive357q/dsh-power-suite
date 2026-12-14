/**
 * Browser-safe & Node-safe session transcript normalizer, secret redactor,
 * and Markdown / Standalone HTML / JSON exporter.
 */

export function redactSecrets(text) {
  let out = String(text || '');
  out = out.replace(/\bsk-(?:proj-|ant-|live-|test-)?[A-Za-z0-9_-]{24,}\b/g, 'sk-***REDACTED***');
  out = out.replace(/\bgh[pousr]_[A-Za-z0-9]{25,}\b/g, 'gh*_***REDACTED***');
  out = out.replace(/\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g, 'AKIA***REDACTED***');
  out = out.replace(/-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, '[PRIVATE KEY REDACTED]');
  out = out.replace(/(Bearer\s+)[A-Za-z0-9._-]{20,}/gi, '$1***REDACTED***');
  return out;
}

export function normalizeMessages(entries, { includeTools = false, redact = true } = {}) {
  const messages = [];
  for (const rawEntry of Array.isArray(entries) ? entries : []) {
    const ev = rawEntry?.event ?? rawEntry;
    if (!ev || typeof ev !== 'object') continue;
    const type = String(ev.type || '');
    const data = ev.data ?? ev;
    const textOf = (val) => {
      if (typeof val === 'string') return val;
      if (Array.isArray(val)) return val.map((p) => (typeof p === 'string' ? p : p?.text ?? '')).join('\n');
      return val ? JSON.stringify(val, null, 2) : '';
    };

    let role = null;
    let body = '';
    if (type.includes('user') || ev.role === 'user') {
      role = 'user';
      body = textOf(data.content ?? data.text ?? ev.content);
    } else if (type.includes('assistant') || ev.role === 'assistant') {
      role = 'assistant';
      body = textOf(data.content ?? data.text ?? ev.content);
    } else if (includeTools && (type.includes('tool') || ev.role === 'tool')) {
      role = 'tool';
      body = textOf(data.output ?? data.result ?? data.arguments ?? ev.content);
    }
    body = body.trim();
    if (!role || !body) continue;
    messages.push({ role, content: redact ? redactSecrets(body) : body });
  }
  return messages;
}

export function exportAsMarkdown(entries, { title = 'DSH Session Export', includeTools = false, redact = true, exportedAt = new Date().toISOString() } = {}) {
  const msgs = normalizeMessages(entries, { includeTools, redact });
  const lines = [
    '---',
    `title: "${String(title).replaceAll('"', '\\"')}"`,
    `exported_at: "${exportedAt}"`,
    `messages: ${msgs.length}`,
    `redacted: ${Boolean(redact)}`,
    '---',
    '',
    `# ${title}`,
    '',
  ];
  for (const m of msgs) {
    if (m.role === 'user') {
      lines.push('## User', '', m.content, '');
    } else if (m.role === 'assistant') {
      lines.push('## Assistant', '', m.content, '');
    } else {
      lines.push('<details><summary>Tool Output</summary>', '', '```text', m.content.slice(0, 4000), '```', '', '</details>', '');
    }
  }
  return lines.join('\n');
}

function escHtml(s) {
  return String(s || '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

export function exportAsHtml(entries, { title = 'DSH Session Export', includeTools = false, redact = true, theme = 'dark', exportedAt = new Date().toISOString() } = {}) {
  const msgs = normalizeMessages(entries, { includeTools, redact });
  const isLight = theme === 'light';
  const bg = isLight ? '#f8fafc' : '#0b101b';
  const card = isLight ? '#ffffff' : '#131b2c';
  const ink = isLight ? '#0f172a' : '#e8eefc';
  const muted = isLight ? '#475569' : '#94a3b8';
  const blocks = msgs.map((m) => `
    <article class="msg msg-${m.role}">
      <header>${m.role.toUpperCase()}</header>
      <pre>${escHtml(m.content)}</pre>
    </article>`).join('\n');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escHtml(title)}</title>
<style>
  body { margin:0; padding:32px 20px; background:${bg}; color:${ink}; font:14px/1.6 system-ui,-apple-system,sans-serif; }
  main { max-width:860px; margin:0 auto; }
  h1 { margin:0 0 6px; font-size:22px; }
  .meta { color:${muted}; font-size:12px; margin-bottom:24px; }
  .msg { background:${card}; border:1px solid #64748b33; border-radius:10px; padding:14px 16px; margin-bottom:14px; }
  .msg header { font-size:11px; font-weight:700; letter-spacing:.8px; color:#60a5fa; margin-bottom:6px; }
  .msg-user header { color:#34d399; }
  .msg-tool header { color:#fbbf24; }
  .msg pre { margin:0; white-space:pre-wrap; font:inherit; }
</style>
</head>
<body><main>
  <h1>${escHtml(title)}</h1>
  <div class="meta">Exported ${escHtml(exportedAt)} · ${msgs.length} messages · Redacted: ${redact ? 'Yes' : 'No'}</div>
  ${blocks}
</main></body>
</html>`;
}

export function exportAsJson(entries, { title = 'DSH Session Export', includeTools = false, redact = true, exportedAt = new Date().toISOString() } = {}) {
  const messages = normalizeMessages(entries, { includeTools, redact });
  return JSON.stringify({ title, exportedAt, redacted: Boolean(redact), count: messages.length, messages }, null, 2);
}

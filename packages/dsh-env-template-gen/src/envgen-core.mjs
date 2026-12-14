/**
 * Pure zero-leak .env parser & typed .env.example template synthesizer.
 * Never returns raw secret values in its output structures.
 */

const SECRET_KEY_RE = /(?:SECRET|TOKEN|KEY|PASS|PWD|CREDENTIAL|AUTH|PRIVATE|COOKIE|SIGNING|DSN|CONN)/i;

function classifyPlaceholder(key, val) {
  const clean = String(val ?? '').trim().replace(/^['"]|['"]$/g, '');
  if (!clean) return { kind: 'empty', placeholder: '' };
  if (SECRET_KEY_RE.test(key)) return { kind: 'secret', placeholder: `YOUR_${key}` };
  if (/^(true|false)$/i.test(clean)) return { kind: 'boolean', placeholder: clean.toLowerCase() };
  if (/^\d+$/.test(clean) && clean.length <= 6) return { kind: 'integer', placeholder: clean };
  if (/^https?:\/\/(localhost|127\.0\.0\.1)/i.test(clean)) return { kind: 'local_url', placeholder: clean };
  if (/^https?:\/\//i.test(clean)) return { kind: 'url', placeholder: 'https://example.com' };
  if (/^[a-z]+:\/\/.+@/i.test(clean)) return { kind: 'secret_uri', placeholder: `YOUR_${key}` };
  return { kind: 'string', placeholder: `<${key.toLowerCase()}>` };
}

export function analyzeDotEnv(rawText) {
  const lines = String(rawText || '').split(/\r?\n/);
  const keys = [];
  const seen = new Map();
  const duplicates = [];
  const emptyKeys = [];
  const templateLines = [];

  for (let idx = 0; idx < lines.length; idx += 1) {
    const line = lines[idx];
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      templateLines.push(line);
      continue;
    }
    const m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/.exec(line);
    if (!m) {
      templateLines.push(`# (unparsed line ${idx + 1})`);
      continue;
    }
    const key = m[1];
    const rawVal = m[2] ?? '';
    const { kind, placeholder } = classifyPlaceholder(key, rawVal);

    if (seen.has(key)) {
      duplicates.push({ key, firstLine: seen.get(key), dupLine: idx + 1 });
    } else {
      seen.set(key, idx + 1);
    }
    if (kind === 'empty') emptyKeys.push(key);

    keys.push({
      key,
      line: idx + 1,
      kind,
      sensitive: kind === 'secret' || kind === 'secret_uri',
      placeholder,
    });
    templateLines.push(`${key}=${placeholder}`);
  }

  return {
    totalKeys: keys.length,
    uniqueKeys: seen.size,
    sensitiveCount: keys.filter((k) => k.sensitive).length,
    duplicates,
    emptyKeys,
    keys,
    exampleTemplate: templateLines.join('\n').trim() + '\n',
  };
}

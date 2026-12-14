// Universal WebCrypto CSP auditor/builder & Subresource Integrity (SRI) generator

const enc = new TextEncoder();

function bytesToBase64(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

export async function computeSriHashes(input) {
  const bytes = input instanceof Uint8Array ? input : enc.encode(String(input ?? ''));
  const [h256, h384, h512] = await Promise.all([
    globalThis.crypto.subtle.digest('SHA-256', bytes),
    globalThis.crypto.subtle.digest('SHA-384', bytes),
    globalThis.crypto.subtle.digest('SHA-512', bytes),
  ]);
  const sha256 = `sha256-${bytesToBase64(new Uint8Array(h256))}`;
  const sha384 = `sha384-${bytesToBase64(new Uint8Array(h384))}`;
  const sha512 = `sha512-${bytesToBase64(new Uint8Array(h512))}`;
  return {
    byteLength: bytes.length,
    sha256,
    sha384,
    sha512,
    scriptTag: `<script src="https://cdn.example.com/app.js" integrity="${sha384}" crossorigin="anonymous"></script>`,
  };
}

export function auditCspPolicy(rawCsp) {
  const cleaned = String(rawCsp ?? '').replace(/^content-security-policy\s*:\s*/i, '').trim();
  const directives = new Map();
  for (const part of cleaned.split(';')) {
    const tokens = part.trim().split(/\s+/).filter(Boolean);
    if (!tokens.length) continue;
    const name = tokens[0].toLowerCase();
    directives.set(name, tokens.slice(1));
  }

  const findings = [];
  const scriptSrc = directives.get('script-src') || directives.get('default-src') || [];
  if (!directives.has('default-src') && !directives.has('script-src')) {
    findings.push({ severity: 'error', rule: 'CSP_NO_DEFAULT', message: 'Missing default-src / script-src fallback directive.' });
  }
  if (scriptSrc.includes("'unsafe-inline'")) {
    findings.push({ severity: 'error', rule: 'CSP_UNSAFE_INLINE', message: "script-src allows 'unsafe-inline' (neutralizes XSS protection; use nonces or hashes)." });
  }
  if (scriptSrc.includes("'unsafe-eval'")) {
    findings.push({ severity: 'error', rule: 'CSP_UNSAFE_EVAL', message: "script-src allows 'unsafe-eval' (permits arbitrary string-to-code execution)." });
  }
  if (scriptSrc.includes('*') || scriptSrc.includes('http:') || scriptSrc.includes('https:') || scriptSrc.includes('data:')) {
    findings.push({ severity: 'error', rule: 'CSP_WILDCARD_SCRIPT', message: 'script-src permits overly broad scheme/wildcard (*, https:, or data:).' });
  }
  if (!(directives.get('object-src') || []).includes("'none'")) {
    findings.push({ severity: 'warn', rule: 'CSP_OBJECT_SRC', message: "Add object-src 'none' to block legacy plugin embeds." });
  }
  if (!directives.has('base-uri')) {
    findings.push({ severity: 'warn', rule: 'CSP_BASE_URI', message: "Add base-uri 'self' (or 'none') to block <base> tag hijacking." });
  }
  if (!directives.has('frame-ancestors')) {
    findings.push({ severity: 'info', rule: 'CSP_FRAME_ANCESTORS', message: "Add frame-ancestors 'none' or 'self' for clickjacking defense." });
  }

  let score = 100;
  for (const f of findings) {
    if (f.severity === 'error') score -= 26;
    else if (f.severity === 'warn') score -= 10;
    else score -= 4;
  }
  score = Math.max(0, score);
  return { score, directiveCount: directives.size, findings };
}

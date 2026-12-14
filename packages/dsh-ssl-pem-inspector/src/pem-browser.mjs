// Browser-safe PEM block boundary scanner & private-key safety detector

const PEM_RE = /-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/g;

export function scanPemBlocks(rawPem) {
  const src = String(rawPem ?? '');
  const blocks = [];
  let hasPrivateKey = false;
  let m;
  while ((m = PEM_RE.exec(src)) !== null) {
    const label = m[1].trim();
    const b64 = m[2].replace(/\s+/g, '');
    const byteLength = Math.floor((b64.length * 3) / 4) - (b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0);
    const isPrivate = label.includes('PRIVATE KEY');
    if (isPrivate) hasPrivateKey = true;
    blocks.push({
      label,
      isPrivate,
      byteLength: Math.max(0, byteLength),
      pem: isPrivate ? null : m[0],
    });
  }
  return { count: blocks.length, hasPrivateKey, blocks };
}

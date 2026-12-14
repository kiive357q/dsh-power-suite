// Browser + Node compatible xxd Hex Dump, HTML Entity & Data-URI codec

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function toHexDump(text, bytesPerRow = 16) {
  const bytes = encoder.encode(String(text ?? ''));
  const lines = [];
  for (let offset = 0; offset < bytes.length; offset += bytesPerRow) {
    const slice = bytes.slice(offset, offset + bytesPerRow);
    const addr = offset.toString(16).padStart(8, '0');
    const hexParts = [];
    for (let i = 0; i < bytesPerRow; i++) {
      hexParts.push(i < slice.length ? slice[i].toString(16).padStart(2, '0') : '  ');
    }
    const ascii = Array.from(slice, (b) => (b >= 0x20 && b <= 0x7e ? String.fromCharCode(b) : '.')).join('');
    lines.push(`${addr}: ${hexParts.join(' ')}  |${ascii}|`);
  }
  return { byteLength: bytes.length, dump: lines.join('\n') };
}

const HTML_ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const HTML_NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', copy: '©' };

export function escapeHtmlEntities(str) {
  return String(str ?? '').replace(/[&<>"']/g, (ch) => HTML_ESC[ch]);
}

export function unescapeHtmlEntities(str) {
  return String(str ?? '').replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (full, body) => {
    if (body.startsWith('#x') || body.startsWith('#X')) {
      const cp = parseInt(body.slice(2), 16);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : full;
    }
    if (body.startsWith('#')) {
      const cp = parseInt(body.slice(1), 10);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : full;
    }
    return Object.prototype.hasOwnProperty.call(HTML_NAMED, body) ? HTML_NAMED[body] : full;
  });
}

function bytesToBase64(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function base64ToBytes(b64) {
  const bin = atob(b64.replace(/\s+/g, ''));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function encodeDataUri(text, mime = 'text/plain;charset=utf-8', asBase64 = true) {
  const s = String(text ?? '');
  if (asBase64) {
    return `data:${mime};base64,${bytesToBase64(encoder.encode(s))}`;
  }
  return `data:${mime},${encodeURIComponent(s)}`;
}

export function inspectDataUri(uri) {
  const m = /^data:([^,]*),(.*)$/s.exec(String(uri ?? '').trim());
  if (!m) throw new Error('Not a valid data: URI');
  const meta = m[1];
  const payload = m[2];
  const isBase64 = /;base64$/i.test(meta);
  const mime = (isBase64 ? meta.slice(0, -7) : meta) || 'text/plain;charset=US-ASCII';
  const bytes = isBase64 ? base64ToBytes(payload) : encoder.encode(decodeURIComponent(payload));
  const isTextLike = /^(text\/|application\/(?:json|xml|javascript)|image\/svg\+xml)/i.test(mime);
  return {
    mime,
    isBase64,
    byteLength: bytes.length,
    decodedText: isTextLike ? decoder.decode(bytes) : null,
  };
}

/**
 * Node crypto hashing, HMAC, encoding, UUID v4, and unbiased CSPRNG secret generator.
 */

import { createHash, createHmac, randomBytes, randomInt, randomUUID } from 'node:crypto';

export const HASH_ALGOS = Object.freeze(['sha256', 'sha512', 'sha1', 'md5']);

export function computeHashes(text, hmacSecret = '') {
  const input = String(text ?? '');
  const digests = {};
  for (const algo of HASH_ALGOS) {
    digests[algo] = createHash(algo).update(input, 'utf8').digest('hex');
  }
  const hmac = hmacSecret
    ? {
        sha256: createHmac('sha256', hmacSecret).update(input, 'utf8').digest('hex'),
        sha512: createHmac('sha512', hmacSecret).update(input, 'utf8').digest('hex'),
      }
    : null;
  return {
    bytes: Buffer.byteLength(input, 'utf8'),
    digests,
    hmac,
  };
}

export function transformCodec(text, op) {
  const input = String(text ?? '');
  switch (op) {
    case 'b64_enc': return Buffer.from(input, 'utf8').toString('base64');
    case 'b64_dec': return Buffer.from(input.trim(), 'base64').toString('utf8');
    case 'b64url_enc': return Buffer.from(input, 'utf8').toString('base64url');
    case 'b64url_dec': return Buffer.from(input.trim(), 'base64url').toString('utf8');
    case 'hex_enc': return Buffer.from(input, 'utf8').toString('hex');
    case 'hex_dec': {
      const clean = input.replace(/\s+/g, '');
      if (clean.length % 2 !== 0 || !/^[0-9a-f]*$/i.test(clean)) throw new Error('Invalid hex string');
      return Buffer.from(clean, 'hex').toString('utf8');
    }
    case 'url_enc': return encodeURIComponent(input);
    case 'url_dec': return decodeURIComponent(input);
    default: throw new Error(`Unsupported codec operation: ${op}`);
  }
}

export function estimateEntropyBits(str) {
  const s = String(str || '');
  if (!s) return 0;
  let pool = 0;
  if (/[a-z]/.test(s)) pool += 26;
  if (/[A-Z]/.test(s)) pool += 26;
  if (/[0-9]/.test(s)) pool += 10;
  if (/[^a-zA-Z0-9]/.test(s)) pool += 32;
  return Number((s.length * Math.log2(Math.max(2, pool))).toFixed(1));
}

export function generateSecret({ kind = 'password', length = 24, symbols = true } = {}) {
  if (kind === 'uuid') {
    const value = randomUUID();
    return { kind, value, entropyBits: 122 };
  }
  if (kind === 'hex') {
    const bytes = Math.max(8, Math.min(64, Math.floor(Number(length) / 2) || 16));
    const value = randomBytes(bytes).toString('hex');
    return { kind, value, entropyBits: bytes * 8 };
  }
  if (kind === 'base64url') {
    const bytes = Math.max(8, Math.min(64, Number(length) || 24));
    const value = randomBytes(bytes).toString('base64url');
    return { kind, value, entropyBits: bytes * 8 };
  }
  const len = Math.max(8, Math.min(128, Number(length) || 24));
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789' + (symbols ? '!@#$%^&*_-+=?' : '');
  let out = '';
  for (let i = 0; i < len; i += 1) {
    out += chars[randomInt(0, chars.length)];
  }
  return { kind: 'password', value: out, entropyBits: estimateEntropyBits(out) };
}

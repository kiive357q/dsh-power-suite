// Universal WebCrypto PBKDF2-SHA256 (210k iter) + AES-256-GCM authenticated envelope

const enc = new TextEncoder();
const dec = new TextDecoder();
const PREFIX = 'dsh-seal:v1';

function toB64(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function fromB64(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function deriveAesKey(passphrase, salt, iterations = 210_000) {
  const pass = String(passphrase ?? '');
  if (pass.length < 8) throw new Error('Passphrase must be at least 8 characters');
  const keyMat = await globalThis.crypto.subtle.importKey(
    'raw',
    enc.encode(pass),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return globalThis.crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    keyMat,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function sealPayload(plaintext, passphrase, iterations = 210_000) {
  const salt = new Uint8Array(16);
  const iv = new Uint8Array(12);
  globalThis.crypto.getRandomValues(salt);
  globalThis.crypto.getRandomValues(iv);
  const key = await deriveAesKey(passphrase, salt, iterations);
  const ct = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    enc.encode(String(plaintext ?? '')),
  );
  return `${PREFIX}:${iterations}:${toB64(salt)}:${toB64(iv)}:${toB64(new Uint8Array(ct))}`;
}

export async function unsealPayload(envelope, passphrase) {
  const parts = String(envelope ?? '').trim().split(':');
  if (parts.length !== 6 || `${parts[0]}:${parts[1]}` !== PREFIX) {
    throw new Error('Invalid dsh-seal:v1 envelope header');
  }
  const iterations = Math.max(10_000, Number(parts[2]) || 210_000);
  const salt = fromB64(parts[3]);
  const iv = fromB64(parts[4]);
  const ct = fromB64(parts[5]);
  const key = await deriveAesKey(passphrase, salt, iterations);
  try {
    const pt = await globalThis.crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
    return dec.decode(pt);
  } catch {
    throw new Error('Authentication failed (wrong passphrase or tampered ciphertext)');
  }
}

// Universal WebCrypto RFC 7636 OAuth 2.1 PKCE S256 & OIDC Authorization URL builder

const enc = new TextEncoder();

function base64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function randomUrlToken(byteLen = 32) {
  const buf = new Uint8Array(byteLen);
  globalThis.crypto.getRandomValues(buf);
  return base64Url(buf);
}

export async function computePkceChallenge(codeVerifier) {
  const v = String(codeVerifier ?? '').trim();
  if (v.length < 43 || v.length > 128) {
    throw new Error('RFC 7636 requires code_verifier length between 43 and 128 characters');
  }
  const digest = await globalThis.crypto.subtle.digest('SHA-256', enc.encode(v));
  return base64Url(new Uint8Array(digest));
}

export async function generatePkceBundle() {
  const codeVerifier = randomUrlToken(48); // 64 base64url chars
  const codeChallenge = await computePkceChallenge(codeVerifier);
  const state = randomUrlToken(18);
  const nonce = randomUrlToken(18);
  return {
    codeVerifier,
    codeChallenge,
    codeChallengeMethod: 'S256',
    state,
    nonce,
  };
}

export function buildOauthAuthorizeUrl({
  authorizeEndpoint = 'https://auth.example.com/oauth2/authorize',
  clientId = 'my-client-id',
  redirectUri = 'http://127.0.0.1:3000/callback',
  scope = 'openid profile email',
  state = '',
  nonce = '',
  codeChallenge = '',
} = {}) {
  const u = new URL(authorizeEndpoint);
  u.searchParams.set('response_type', 'code');
  u.searchParams.set('client_id', clientId);
  u.searchParams.set('redirect_uri', redirectUri);
  if (scope) u.searchParams.set('scope', scope);
  if (state) u.searchParams.set('state', state);
  if (nonce) u.searchParams.set('nonce', nonce);
  if (codeChallenge) {
    u.searchParams.set('code_challenge', codeChallenge);
    u.searchParams.set('code_challenge_method', 'S256');
  }
  return u.toString();
}

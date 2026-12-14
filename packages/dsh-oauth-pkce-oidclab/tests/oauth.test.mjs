import test from 'node:test';
import assert from 'node:assert/strict';
import { buildOauthAuthorizeUrl, computePkceChallenge, generatePkceBundle } from '../src/oauth-core.mjs';
import { apply } from '../src/index.mjs';

test('RFC 7636 Appendix B PKCE S256 test vector & OAuth URL builder pass', async () => {
  // RFC 7636 Appendix B official vector:
  const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
  const expectedChallenge = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM';
  assert.equal(await computePkceChallenge(verifier), expectedChallenge);

  const b = await generatePkceBundle();
  assert.ok(b.codeVerifier.length >= 43);

  const url = buildOauthAuthorizeUrl({ codeChallenge: expectedChallenge, state: 's1' });
  assert.match(url, /code_challenge_method=S256/);
});

test('host plugin serves /pkce and /oauth-url slash commands', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const p = await cmds.get('pkce').handler();
  assert.equal(p.kind, 'success');
  assert.match(p.text, /code_challenge \(S256\):/);

  const u = await cmds.get('oauth-url').handler({ rawInput: 'https://idp.test/auth cid1 http://127.0.0.1/cb openid' });
  assert.equal(u.kind, 'success');
  assert.match(u.text, /client_id=cid1/);
});

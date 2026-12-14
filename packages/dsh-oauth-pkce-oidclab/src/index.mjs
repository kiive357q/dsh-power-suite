import { buildOauthAuthorizeUrl, generatePkceBundle } from './oauth-core.mjs';

export const name = 'oauth-pkce-oidclab';
export const inject = ['webServer'];

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

export async function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/oauth-lab-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/oauth-lab-api'.length) || '/';
        if (req.method === 'GET' && sub === '/pkce') {
          sendJson(res, 200, { ok: true, ...(await generatePkceBundle()) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'oauth-pkce-oidclab: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'pkce',
      description: 'Generate CSPRNG RFC 7636 OAuth 2.1 PKCE S256 code_verifier, code_challenge, state & nonce (zero tokens)',
      input: '',
      handler: async () => {
        const b = await generatePkceBundle();
        return {
          kind: 'success',
          text: [
            `code_verifier:         ${b.codeVerifier}`,
            `code_challenge (S256): ${b.codeChallenge}`,
            `state:                 ${b.state}`,
            `nonce:                 ${b.nonce}`,
          ].join('\n'),
        };
      },
    }), 'oauth-pkce-oidclab: /pkce');

    cmdCtx.effect(() => commands.register({
      name: 'oauth-url',
      description: 'Build an OAuth 2.1 + PKCE S256 authorization URL offline (zero tokens)',
      input: '<authorizeEndpoint> <clientId> <redirectUri> [scopes]',
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        if (parts.length < 3) return { kind: 'error', text: 'Usage: /oauth-url https://idp.example.com/authorize client123 http://127.0.0.1:3000/cb openid' };
        try {
          const pkce = await generatePkceBundle();
          const url = buildOauthAuthorizeUrl({
            authorizeEndpoint: parts[0],
            clientId: parts[1],
            redirectUri: parts[2],
            scope: parts.slice(3).join(' ') || 'openid profile',
            state: pkce.state,
            nonce: pkce.nonce,
            codeChallenge: pkce.codeChallenge,
          });
          return { kind: 'success', text: `Authorize URL:\n${url}\n\nSave code_verifier for token exchange:\n${pkce.codeVerifier}` };
        } catch (err) {
          return { kind: 'error', text: err.message };
        }
      },
    }), 'oauth-pkce-oidclab: /oauth-url');
  });
}

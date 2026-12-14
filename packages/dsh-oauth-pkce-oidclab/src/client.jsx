import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { buildOauthAuthorizeUrl, generatePkceBundle } from './oauth-core.mjs';

const PLUGIN_ID = 'dsh-oauth-pkce-oidclab';
const TAB_KIND = 'oauth-pkce-oidclab';
export const inject = ['slots'];

function makeStore() {
  let open = false;
  const ls = new Set();
  return {
    getSnapshot: () => open,
    subscribe: (fn) => { ls.add(fn); return () => ls.delete(fn); },
    toggle: () => { open = !open; ls.forEach((fn) => fn()); },
    close: () => { open = false; ls.forEach((fn) => fn()); },
  };
}

function KeyShieldIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="8" cy="15" r="4" />
      <path d="M10.85 12.15L19 4M18 5l2 2M15 8l2 2" />
    </svg>
  );
}

function OauthPkcePanel({ onClose }) {
  const [endpoint, setEndpoint] = useState('https://auth.example.com/oauth2/authorize');
  const [clientId, setClientId] = useState('web-client-prod');
  const [redirectUri, setRedirectUri] = useState('http://127.0.0.1:3000/auth/callback');
  const [scope, setScope] = useState('openid profile email');
  const [pkce, setPkce] = useState(null);
  const [notice, setNotice] = useState('');

  const regenerate = () => {
    generatePkceBundle().then(setPkce);
  };
  useEffect(() => { regenerate(); }, []);

  const authUrl = useMemo(() => {
    try {
      return buildOauthAuthorizeUrl({
        authorizeEndpoint: endpoint,
        clientId,
        redirectUri,
        scope,
        state: pkce?.state,
        nonce: pkce?.nonce,
        codeChallenge: pkce?.codeChallenge,
      });
    } catch {
      return '';
    }
  }, [endpoint, clientId, redirectUri, scope, pkce]);

  const copy = async (txt, msg) => {
    try {
      await navigator.clipboard.writeText(txt);
      setNotice(msg);
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="oau-panel">
      <div className="oau-head">
        <strong>OAuth 2.1 PKCE &amp; OIDC Lab</strong>
        <div className="oau-row">
          <button type="button" onClick={regenerate}>Regenerate PKCE</button>
          <button type="button" className="oau-primary" onClick={() => copy(authUrl, 'Copied Authorization URL.')}>Copy URL</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="oau-grid2">
        <input type="text" value={endpoint} onChange={(e) => setEndpoint(e.target.value)} placeholder="Authorize endpoint" />
        <input type="text" value={redirectUri} onChange={(e) => setRedirectUri(e.target.value)} placeholder="Redirect URI" />
        <input type="text" value={clientId} onChange={(e) => setClientId(e.target.value)} placeholder="client_id" />
        <input type="text" value={scope} onChange={(e) => setScope(e.target.value)} placeholder="scopes" />
      </div>

      {pkce && (
        <pre className="oau-pre">{`code_verifier:  ${pkce.codeVerifier}\ncode_challenge: ${pkce.codeChallenge}\nmethod:         S256\nstate:          ${pkce.state}\nnonce:          ${pkce.nonce}`}</pre>
      )}
      {authUrl && <pre className="oau-pre">{authUrl}</pre>}
      {notice && <div className="oau-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="oau-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="oau-modal"><OauthPkcePanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="oau-tbtn" title="OAuth 2.1 PKCE S256 & OIDC URL Generator" aria-label="OAuth PKCE" onClick={onOpen}>
      <KeyShieldIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __OAUTH_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'oauth-pkce-oidclab: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'OAuth PKCE',
      guide: [{ id: 'oauth-pkce-oidclab', order: 83, title: () => 'OAuth 2.1 PKCE Lab', description: () => 'CSPRNG RFC 7636 PKCE S256 challenge & OIDC authorize URL builder', icon: KeyShieldIcon }],
    });
  }, 'oauth-pkce-oidclab: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <OauthPkcePanel />,
  )), 'oauth-pkce-oidclab: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'oauth-pkce-oidclab-modal', order: 105, inject: () => ({ store }) },
    ModalHost,
  )), 'oauth-pkce-oidclab: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'oauth-pkce-oidclab-trigger', order: 18, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'oauth-pkce-oidclab: trigger');
}

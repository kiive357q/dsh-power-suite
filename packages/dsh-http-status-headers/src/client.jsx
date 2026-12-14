import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { auditSecurityHeaders, buildCorsHeaders, lookupHttpStatus } from './http-core.mjs';

const PLUGIN_ID = 'dsh-http-status-headers';
const TAB_KIND = 'http-status-headers';
export const inject = ['slots'];

const SAMPLE_HEADERS = `HTTP/2 200
content-type: application/json
server: nginx/1.25.0
x-content-type-options: nosniff
strict-transport-security: max-age=31536000; includeSubDomains`;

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

function ServerShieldIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="6" rx="1.5" />
      <rect x="3" y="14" width="18" height="6" rx="1.5" />
      <circle cx="7" cy="7" r="1" fill="currentColor" />
      <circle cx="7" cy="17" r="1" fill="currentColor" />
    </svg>
  );
}

function HttpRefPanel({ onClose }) {
  const [tab, setTab] = useState('status');
  const [query, setQuery] = useState('');
  const [rawHeaders, setRawHeaders] = useState(SAMPLE_HEADERS);
  const [origin, setOrigin] = useState('https://app.example.com');
  const [credentials, setCredentials] = useState(true);
  const [notice, setNotice] = useState('');

  const codes = useMemo(() => lookupHttpStatus(query), [query]);
  const audit = useMemo(() => auditSecurityHeaders(rawHeaders), [rawHeaders]);
  const cors = useMemo(() => buildCorsHeaders({ origin, credentials }), [origin, credentials]);

  const copyText = async (txt, msg) => {
    try {
      await navigator.clipboard.writeText(txt);
      setNotice(msg);
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="ht-panel">
      <div className="ht-head">
        <strong>HTTP Status &amp; Headers</strong>
        <div className="ht-row">
          {['status', 'audit', 'cors'].map((t) => (
            <button key={t} type="button" className={tab === t ? 'ht-primary' : ''} onClick={() => setTab(t)}>
              {t.toUpperCase()}
            </button>
          ))}
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      {tab === 'status' && (
        <>
          <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search code (e.g. 429, 308) or keyword (redirect, rate)" />
          <div className="ht-list">
            {codes.map((s) => (
              <div key={s.code} className="ht-item">
                <b>{s.code}</b> <span>{s.phrase}</span>
                <small>{s.summary}</small>
              </div>
            ))}
          </div>
        </>
      )}

      {tab === 'audit' && (
        <>
          <textarea rows={5} value={rawHeaders} onChange={(e) => setRawHeaders(e.target.value)} spellCheck={false} />
          <div className="ht-stats">
            <strong>Grade: {audit.grade} ({audit.score}/100)</strong>
            <span>Headers parsed: {audit.headerCount}</span>
            {audit.leaks.length > 0 && <span className="ht-warn">Leaks: {audit.leaks.join(', ')}</span>}
          </div>
          <div className="ht-list">
            {audit.findings.map((f) => (
              <div key={f.header} className={`ht-item ${f.status === 'pass' ? 'is-ok' : 'is-miss'}`}>
                <b>{f.status === 'pass' ? 'PASS' : 'MISS'}</b>
                <code>{f.header}</code>
                <small>{f.status === 'pass' ? f.value : f.fix}</small>
              </div>
            ))}
          </div>
        </>
      )}

      {tab === 'cors' && (
        <>
          <div className="ht-row">
            <input type="text" value={origin} onChange={(e) => setOrigin(e.target.value)} placeholder="Allowed origin" />
            <label className="ht-chk">
              <input type="checkbox" checked={credentials} onChange={(e) => setCredentials(e.target.checked)} />
              Credentials
            </label>
            <button type="button" className="ht-primary" onClick={() => copyText(cors.text, 'Copied CORS headers.')}>Copy</button>
          </div>
          {cors.warnings.length > 0 && <div className="ht-warnbox">{cors.warnings.join(' ')}</div>}
          <pre className="ht-pre">{cors.text}</pre>
        </>
      )}
      {notice && <div className="ht-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="ht-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="ht-modal"><HttpRefPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="ht-tbtn" title="HTTP Status Reference, Security Header Auditor & CORS Builder" aria-label="HTTP Reference" onClick={onOpen}>
      <ServerShieldIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __HTTP_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'http-status-headers: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'HTTP Ref',
      guide: [{ id: 'http-status-headers', order: 53, title: () => 'HTTP Status & Headers', description: () => 'RFC status lookup, response security header grader & CORS builder', icon: ServerShieldIcon }],
    });
  }, 'http-status-headers: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <HttpRefPanel />,
  )), 'http-status-headers: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'http-status-headers-modal', order: 75, inject: () => ({ store }) },
    ModalHost,
  )), 'http-status-headers: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'http-status-headers-trigger', order: 48, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'http-status-headers: trigger');
}

import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { auditCspPolicy, computeSriHashes } from './csp-core.mjs';

const PLUGIN_ID = 'dsh-csp-sri-builder';
const TAB_KIND = 'csp-sri-builder';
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

function ShieldCheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <polyline points="9 12 11 14 15 10" />
    </svg>
  );
}

function CspSriPanel({ onClose }) {
  const [tab, setTab] = useState('csp');
  const [csp, setCsp] = useState("default-src 'self'; script-src 'self' 'unsafe-inline'; img-src 'self' https:");
  const [asset, setAsset] = useState('console.log("hello sri");');
  const [sri, setSri] = useState(null);

  const audit = useMemo(() => auditCspPolicy(csp), [csp]);
  useEffect(() => {
    let alive = true;
    computeSriHashes(asset).then((r) => { if (alive) setSri(r); });
    return () => { alive = false; };
  }, [asset]);

  return (
    <div className="csp-panel">
      <div className="csp-head">
        <strong>CSP &amp; SRI Studio</strong>
        <div className="csp-row">
          <button type="button" className={tab === 'csp' ? 'csp-primary' : ''} onClick={() => setTab('csp')}>CSP Audit</button>
          <button type="button" className={tab === 'sri' ? 'csp-primary' : ''} onClick={() => setTab('sri')}>SRI Hash</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      {tab === 'csp' ? (
        <>
          <textarea rows={4} value={csp} onChange={(e) => setCsp(e.target.value)} spellCheck={false} />
          <div className="csp-meta">CSP Score: <b>{audit.score}/100</b> ({audit.directiveCount} directives)</div>
          <div className="csp-list">
            {!audit.findings.length ? (
              <div className="csp-ok">Hardened CSP policy — 0 XSS bypass findings!</div>
            ) : (
              audit.findings.map((f, i) => (
                <div key={i} className={`csp-item sev-${f.severity}`}>
                  <b>{f.severity.toUpperCase()}</b> <code>{f.rule}</code> <span>{f.message}</span>
                </div>
              ))
            )}
          </div>
        </>
      ) : (
        <>
          <textarea rows={4} value={asset} onChange={(e) => setAsset(e.target.value)} spellCheck={false} />
          {sri && (
            <pre className="csp-pre">{`${sri.sha256}\n${sri.sha384}\n${sri.sha512}\n\n${sri.scriptTag}`}</pre>
          )}
        </>
      )}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="csp-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="csp-modal"><CspSriPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="csp-tbtn" title="Content-Security-Policy Auditor & SRI Hash Builder" aria-label="CSP SRI" onClick={onOpen}>
      <ShieldCheckIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __CSP_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'csp-sri-builder: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'CSP & SRI',
      guide: [{ id: 'csp-sri-builder', order: 82, title: () => 'CSP & SRI Builder', description: () => 'Content-Security-Policy XSS bypass auditor & SRI sha256/384/512 generator', icon: ShieldCheckIcon }],
    });
  }, 'csp-sri-builder: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <CspSriPanel />,
  )), 'csp-sri-builder: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'csp-sri-builder-modal', order: 104, inject: () => ({ store }) },
    ModalHost,
  )), 'csp-sri-builder: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'csp-sri-builder-trigger', order: 19, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'csp-sri-builder: trigger');
}

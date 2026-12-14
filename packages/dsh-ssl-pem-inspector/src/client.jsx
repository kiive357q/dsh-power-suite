import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { scanPemBlocks } from './pem-browser.mjs';

const PLUGIN_ID = 'dsh-ssl-pem-inspector';
const TAB_KIND = 'ssl-pem-inspector';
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

function CertIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="14" rx="2" />
      <circle cx="12" cy="11" r="2.5" />
      <path d="M10.5 13.5L9 20l3-1.5L15 20l-1.5-6.5" />
    </svg>
  );
}

function SslPemPanel({ onClose }) {
  const [pem, setPem] = useState('');
  const [filePath, setFilePath] = useState('');
  const [decoded, setDecoded] = useState(null);
  const [err, setErr] = useState('');

  const quick = useMemo(() => scanPemBlocks(pem), [pem]);

  const inspectServer = async (useFile) => {
    setErr('');
    try {
      const resp = await fetch('/ssl-pem-api/inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(useFile ? { file: filePath } : { pem }),
      });
      const json = await resp.json();
      if (!json.ok) throw new Error(json.error || 'Inspect failed');
      setDecoded(json);
    } catch (e) {
      setErr(e.message);
    }
  };

  return (
    <div className="pem-panel">
      <div className="pem-head">
        <strong>SSL / PEM Inspector</strong>
        <div className="pem-row">
          <button type="button" className="pem-primary" onClick={() => inspectServer(false)}>Decode PEM</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="pem-row">
        <input type="text" value={filePath} onChange={(e) => setFilePath(e.target.value)} placeholder="Local cert path (e.g. ./certs/fullchain.pem)" />
        <button type="button" onClick={() => inspectServer(true)}>Read File</button>
      </div>

      <textarea
        rows={5}
        value={pem}
        onChange={(e) => setPem(e.target.value)}
        placeholder="Paste -----BEGIN CERTIFICATE----- or -----BEGIN PUBLIC KEY----- block..."
        spellCheck={false}
      />

      {quick.hasPrivateKey && (
        <div className="pem-danger">WARNING: PRIVATE KEY block detected! Never paste production private keys into chat.</div>
      )}

      {quick.count > 0 && (
        <div className="pem-meta">
          Blocks detected locally: {quick.blocks.map((b, i) => `${b.label} (${b.byteLength}B)`).join(' · ')}
        </div>
      )}

      {err && <div className="pem-danger">{err}</div>}

      {decoded && (
        <div className="pem-list">
          {decoded.certs.map((c, i) => (
            <div key={i} className={`pem-card st-${c.status}`}>
              <div className="pem-row">
                <strong>Cert #{i + 1}</strong>
                <span>{c.status.toUpperCase()} ({c.daysRemaining}d)</span>
                <span>{c.keyType}{c.keySize ? ` ${c.keySize}` : ''}</span>
              </div>
              <div><b>Subject:</b> {c.subject.replace(/\n/g, ', ')}</div>
              <div><b>Issuer:</b> {c.issuer.replace(/\n/g, ', ')}</div>
              <div><b>Valid:</b> {c.validFrom} → {c.validTo}</div>
              {c.subjectAltName && <div><b>SANs:</b> {c.subjectAltName}</div>}
              <div><b>SHA-256:</b> <code>{c.fingerprint256}</code></div>
            </div>
          ))}
          {decoded.publicKeys.map((pk, i) => (
            <div key={`pk-${i}`} className="pem-card">
              <strong>{pk.label}</strong>: {pk.keyType} ({pk.byteLength}B)
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="pem-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="pem-modal"><SslPemPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="pem-tbtn" title="Offline X.509 SSL/TLS PEM Certificate Inspector" aria-label="SSL PEM Inspector" onClick={onOpen}>
      <CertIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __PEM_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'ssl-pem-inspector: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'SSL / PEM',
      guide: [{ id: 'ssl-pem-inspector', order: 62, title: () => 'SSL / PEM Inspector', description: () => 'Offline X.509 certificate expiry, SANs, SHA-256 & private-key guard', icon: CertIcon }],
    });
  }, 'ssl-pem-inspector: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <SslPemPanel />,
  )), 'ssl-pem-inspector: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'ssl-pem-inspector-modal', order: 84, inject: () => ({ store }) },
    ModalHost,
  )), 'ssl-pem-inspector: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'ssl-pem-inspector-trigger', order: 39, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'ssl-pem-inspector: trigger');
}

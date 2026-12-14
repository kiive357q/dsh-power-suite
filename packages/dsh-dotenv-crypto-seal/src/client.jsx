import React, { useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { sealPayload, unsealPayload } from './seal-core.mjs';

const PLUGIN_ID = 'dsh-dotenv-crypto-seal';
const TAB_KIND = 'dotenv-crypto-seal';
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

function VaultLockIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <circle cx="12" cy="12" r="3" />
      <line x1="12" y1="15" x2="12" y2="17" />
    </svg>
  );
}

function CryptoSealPanel({ onClose }) {
  const [pass, setPass] = useState('');
  const [input, setInput] = useState('DB_HOST=127.0.0.1\nFEATURE_FLAG=true');
  const [output, setOutput] = useState('');
  const [err, setErr] = useState('');

  const doSeal = async () => {
    setErr('');
    try {
      setOutput(await sealPayload(input, pass));
    } catch (e) {
      setErr(e.message);
    }
  };

  const doUnseal = async () => {
    setErr('');
    try {
      setOutput(await unsealPayload(input, pass));
    } catch (e) {
      setErr(e.message);
    }
  };

  return (
    <div className="sel-panel">
      <div className="sel-head">
        <strong>AES-256-GCM Config Sealer</strong>
        <div className="sel-row">
          <button type="button" className="sel-primary" onClick={doSeal}>Seal</button>
          <button type="button" onClick={doUnseal}>Unseal</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <input
        type="password"
        value={pass}
        onChange={(e) => setPass(e.target.value)}
        placeholder="Passphrase (>= 8 chars, PBKDF2-SHA256 210k iter, client-local)"
      />
      <textarea rows={5} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Plaintext config or dsh-seal:v1:... envelope" spellCheck={false} />
      {err && <div className="sel-err">{err}</div>}
      {output && <pre className="sel-pre">{output}</pre>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="sel-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="sel-modal"><CryptoSealPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="sel-tbtn" title="Client-Local AES-256-GCM Config Sealer" aria-label="Config Sealer" onClick={onOpen}>
      <VaultLockIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __SEAL_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'dotenv-crypto-seal: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Config Seal',
      guide: [{ id: 'dotenv-crypto-seal', order: 88, title: () => 'AES-256-GCM Config Sealer', description: () => 'Client-local PBKDF2 (210k) + AES-256-GCM encrypted config envelope', icon: VaultLockIcon }],
    });
  }, 'dotenv-crypto-seal: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <CryptoSealPanel />,
  )), 'dotenv-crypto-seal: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'dotenv-crypto-seal-modal', order: 110, inject: () => ({ store }) },
    ModalHost,
  )), 'dotenv-crypto-seal: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'dotenv-crypto-seal-trigger', order: 13, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'dotenv-crypto-seal: trigger');
}

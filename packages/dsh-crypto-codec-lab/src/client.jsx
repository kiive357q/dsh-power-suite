import React, { useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

const PLUGIN_ID = 'dsh-crypto-codec-lab';
const TAB_KIND = 'crypto-codec-lab';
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

function KeyIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="7.5" cy="15.5" r="5.5" />
      <path d="m21 2-9.6 9.6" />
      <path d="m15.5 7.5 3 3L22 7l-3-3" />
    </svg>
  );
}

function CryptoPanel({ onClose }) {
  const [tab, setTab] = useState('hash');
  const [text, setText] = useState('hello deepseek harness');
  const [hmacKey, setHmacKey] = useState('');
  const [hashRes, setHashRes] = useState(null);
  const [codecOut, setCodecOut] = useState('');
  const [genKind, setGenKind] = useState('password');
  const [genLen, setGenLen] = useState(28);
  const [genRes, setGenRes] = useState(null);
  const [notice, setNotice] = useState('');

  const runHash = async () => {
    const r = await fetch('/crypto-lab-api/hash', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, hmacSecret: hmacKey }),
    }).then((x) => x.json());
    setHashRes(r);
  };

  const runCodec = async (op) => {
    const r = await fetch('/crypto-lab-api/codec', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, op }),
    }).then((x) => x.json());
    setCodecOut(r.ok ? r.output : `Error: ${r.error}`);
  };

  const runGen = async () => {
    const r = await fetch('/crypto-lab-api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: genKind, length: Number(genLen) }),
    }).then((x) => x.json());
    setGenRes(r);
  };

  const copy = async (val) => {
    try {
      await navigator.clipboard.writeText(val);
      setNotice('Copied to clipboard.');
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="ccl-panel">
      <div className="ccl-head">
        <strong>Crypto & Codec Lab</strong>
        {onClose && <button type="button" onClick={onClose}>×</button>}
      </div>

      <div className="ccl-tabs">
        <button type="button" aria-pressed={tab === 'hash'} onClick={() => setTab('hash')}>Hash / HMAC</button>
        <button type="button" aria-pressed={tab === 'codec'} onClick={() => setTab('codec')}>Codecs</button>
        <button type="button" aria-pressed={tab === 'gen'} onClick={() => setTab('gen')}>Secret Gen</button>
      </div>

      {tab !== 'gen' && (
        <textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="Input text..." />
      )}

      {tab === 'hash' && (
        <div className="ccl-stack">
          <div className="ccl-row">
            <input className="ccl-input" value={hmacKey} onChange={(e) => setHmacKey(e.target.value)} placeholder="Optional HMAC secret" />
            <button type="button" className="ccl-primary" onClick={runHash}>Hash</button>
          </div>
          {hashRes?.ok && (
            <div className="ccl-out">
              {Object.entries(hashRes.digests).map(([algo, hex]) => (
                <div key={algo} className="ccl-digest">
                  <small>{algo.toUpperCase()}</small>
                  <code onClick={() => copy(hex)} title="Click to copy">{hex}</code>
                </div>
              ))}
              {hashRes.hmac && (
                <div className="ccl-digest">
                  <small>HMAC-SHA256</small>
                  <code onClick={() => copy(hashRes.hmac.sha256)}>{hashRes.hmac.sha256}</code>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'codec' && (
        <div className="ccl-stack">
          <div className="ccl-btns">
            {[
              ['b64_enc', 'B64 Enc'], ['b64_dec', 'B64 Dec'],
              ['b64url_enc', 'B64URL Enc'], ['b64url_dec', 'B64URL Dec'],
              ['hex_enc', 'Hex Enc'], ['hex_dec', 'Hex Dec'],
              ['url_enc', 'URL Enc'], ['url_dec', 'URL Dec'],
            ].map(([op, label]) => (
              <button key={op} type="button" onClick={() => runCodec(op)}>{label}</button>
            ))}
          </div>
          {codecOut && (
            <div className="ccl-out">
              <pre>{codecOut}</pre>
              <button type="button" onClick={() => copy(codecOut)}>Copy</button>
            </div>
          )}
        </div>
      )}

      {tab === 'gen' && (
        <div className="ccl-stack">
          <div className="ccl-row">
            <select value={genKind} onChange={(e) => setGenKind(e.target.value)}>
              <option value="password">Password</option>
              <option value="uuid">UUID v4</option>
              <option value="hex">Hex Token</option>
              <option value="base64url">Base64URL Token</option>
            </select>
            <input type="number" className="ccl-input" min={8} max={128} value={genLen} onChange={(e) => setGenLen(e.target.value)} />
            <button type="button" className="ccl-primary" onClick={runGen}>Generate</button>
          </div>
          {genRes?.ok && (
            <div className="ccl-out">
              <small>Entropy: ~{genRes.entropyBits} bits (CSPRNG)</small>
              <pre>{genRes.value}</pre>
              <button type="button" onClick={() => copy(genRes.value)}>Copy Secret</button>
            </div>
          )}
        </div>
      )}
      {notice && <div className="ccl-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="ccl-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="ccl-modal"><CryptoPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="ccl-tbtn" title="Crypto & Codec Lab" aria-label="Crypto & Codec Lab" onClick={onOpen}>
      <KeyIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __CCL_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'crypto-codec-lab: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Crypto Lab',
      guide: [{ id: 'crypto-codec-lab', order: 28, title: () => 'Crypto & Codec Lab', description: () => 'Offline SHA-256/HMAC, Base64/Hex/URL codec & CSPRNG generator', icon: KeyIcon }],
    });
  }, 'crypto-codec-lab: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <CryptoPanel />,
  )), 'crypto-codec-lab: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'crypto-codec-lab-modal', order: 50, inject: () => ({ store }) },
    ModalHost,
  )), 'crypto-codec-lab: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'crypto-codec-lab-trigger', order: 73, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'crypto-codec-lab: trigger');
}

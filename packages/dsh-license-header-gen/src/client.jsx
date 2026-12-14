import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { renderLicenseBundle, SPDX_CATALOG } from './spdx-core.mjs';

const PLUGIN_ID = 'dsh-license-header-gen';
const TAB_KIND = 'license-header-gen';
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

function ScaleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="12" y1="3" x2="12" y2="21" />
      <path d="M5 7h14M7 21h10" />
      <path d="M5 7l-2.5 6h5L5 7zM19 7l-2.5 6h5L19 7z" />
    </svg>
  );
}

function SpdxPanel({ onClose }) {
  const [spdxId, setSpdxId] = useState('MIT');
  const [holder, setHolder] = useState('Open Source Contributors');
  const [year, setYear] = useState(String(new Date().getUTCFullYear()));
  const [style, setStyle] = useState('//');
  const [notice, setNotice] = useState('');

  const bundle = useMemo(
    () => renderLicenseBundle(spdxId, { year, holder, commentStyle: style }),
    [spdxId, year, holder, style],
  );

  const copy = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      setNotice(`Copied ${label}.`);
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="spx-panel">
      <div className="spx-head">
        <strong>SPDX License Generator</strong>
        <div className="spx-row">
          <button type="button" onClick={() => copy(bundle.header, 'SPDX header')}>Copy Header</button>
          <button type="button" className="spx-primary" onClick={() => copy(bundle.licenseText, 'LICENSE text')}>Copy LICENSE</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="spx-chips">
        {Object.keys(SPDX_CATALOG).map((id) => (
          <button key={id} type="button" className={spdxId === id ? 'spx-primary' : ''} onClick={() => setSpdxId(id)}>
            {id}
          </button>
        ))}
      </div>

      <div className="spx-row">
        <input type="text" value={holder} onChange={(e) => setHolder(e.target.value)} placeholder="Copyright holder" />
        <input type="text" className="spx-yr" value={year} onChange={(e) => setYear(e.target.value)} placeholder="Year" />
        <select value={style} onChange={(e) => setStyle(e.target.value)}>
          <option value="//">// JS/TS/Go/Rust</option>
          <option value="#"># Python/Shell/YAML</option>
          <option value="/*">/* C/CSS/Java */</option>
          <option value="--">-- SQL/Lua</option>
        </select>
      </div>

      <div className="spx-meta">
        <span>{bundle.name}</span>
        <span>Category: <b>{bundle.category}</b></span>
        <span>Patent Grant: <b>{bundle.patentGrant ? 'Yes' : 'No'}</b></span>
      </div>

      <pre className="spx-pre">{bundle.header}</pre>
      <pre className="spx-pre">{bundle.licenseText}</pre>
      {notice && <div className="spx-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="spx-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="spx-modal"><SpdxPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="spx-tbtn" title="SPDX OSS License & Source Header Generator" aria-label="SPDX Generator" onClick={onOpen}>
      <ScaleIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __SPDX_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'license-header-gen: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'SPDX Gen',
      guide: [{ id: 'license-header-gen', order: 68, title: () => 'SPDX License Generator', description: () => 'Standard OSS LICENSE text & multi-language SPDX header generator', icon: ScaleIcon }],
    });
  }, 'license-header-gen: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <SpdxPanel />,
  )), 'license-header-gen: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'license-header-gen-modal', order: 90, inject: () => ({ store }) },
    ModalHost,
  )), 'license-header-gen: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'license-header-gen-trigger', order: 33, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'license-header-gen: trigger');
}

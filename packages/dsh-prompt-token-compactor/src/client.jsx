import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { jsonToToon } from './compact-core.mjs';

const PLUGIN_ID = 'dsh-prompt-token-compactor';
const TAB_KIND = 'prompt-token-compactor';
export const inject = ['slots'];

const SAMPLE_JSON = `[
  { "userId": 101, "role": "admin", "region": "ap-east", "notes": null, "active": true },
  { "userId": 102, "role": "editor", "region": "eu-west", "notes": "", "active": true },
  { "userId": 103, "role": "viewer", "region": "us-east", "notes": null, "active": false }
]`;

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

function ZipIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="4 14 10 14 10 20" />
      <polyline points="20 10 14 10 14 4" />
      <line x1="14" y1="10" x2="21" y2="3" />
      <line x1="3" y1="21" x2="10" y2="14" />
    </svg>
  );
}

function TokenCompactorPanel({ onClose }) {
  const [src, setSrc] = useState(SAMPLE_JSON);
  const [pruneNulls, setPruneNulls] = useState(true);
  const [notice, setNotice] = useState('');

  const res = useMemo(() => {
    try { return { ok: true, data: jsonToToon(src, { pruneNulls }) }; }
    catch (e) { return { ok: false, error: e.message }; }
  }, [src, pruneNulls]);

  const copyOut = async () => {
    if (!res.ok) return;
    try {
      await navigator.clipboard.writeText(res.data.compact);
      setNotice(`Copied compacted payload (saved ${res.data.savedPct}%).`);
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="cpt-panel">
      <div className="cpt-head">
        <strong>Prompt Token Compactor</strong>
        <div className="cpt-row">
          <label className="cpt-chk">
            <input type="checkbox" checked={pruneNulls} onChange={(e) => setPruneNulls(e.target.checked)} />
            Prune nulls
          </label>
          <button type="button" className="cpt-primary" onClick={copyOut}>Copy TOON</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <textarea rows={7} value={src} onChange={(e) => setSrc(e.target.value)} spellCheck={false} />

      {!res.ok ? (
        <div className="cpt-err">JSON error: {res.error}</div>
      ) : (
        <>
          <div className="cpt-stats">
            <strong className="cpt-save">Saved {res.data.savedPct}%</strong>
            <span>~{res.data.origTokens} → ~{res.data.compactTokens} tokens</span>
            <span>({res.data.originalChars} → {res.data.compactChars} chars)</span>
          </div>
          <pre className="cpt-pre">{res.data.compact}</pre>
        </>
      )}
      {notice && <div className="cpt-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="cpt-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="cpt-modal"><TokenCompactorPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="cpt-tbtn" title="LLM Prompt JSON-to-TOON Token Compactor" aria-label="Token Compactor" onClick={onOpen}>
      <ZipIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __COMPACT_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'prompt-token-compactor: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Token Compact',
      guide: [{ id: 'prompt-token-compactor', order: 79, title: () => 'Prompt Token Compactor', description: () => 'Schema-once TOON/TSV & null-pruned JSON context token compressor', icon: ZipIcon }],
    });
  }, 'prompt-token-compactor: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <TokenCompactorPanel />,
  )), 'prompt-token-compactor: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'prompt-token-compactor-modal', order: 101, inject: () => ({ store }) },
    ModalHost,
  )), 'prompt-token-compactor: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'prompt-token-compactor-trigger', order: 22, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'prompt-token-compactor: trigger');
}

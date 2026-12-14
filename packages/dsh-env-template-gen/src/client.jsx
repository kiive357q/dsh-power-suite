import React, { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

const PLUGIN_ID = 'dsh-env-template-gen';
const TAB_KIND = 'env-template-gen';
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

function LockDocIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="11" width="18" height="11" rx="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

function EnvGenPanel({ onClose }) {
  const [cwd, setCwd] = useState('');
  const [data, setData] = useState(null);
  const [notice, setNotice] = useState('');

  const inspect = useCallback(async () => {
    try {
      const qs = cwd.trim() ? `?cwd=${encodeURIComponent(cwd.trim())}` : '';
      const r = await fetch(`/env-template-api/inspect${qs}`).then((x) => x.json());
      setData(r);
    } catch (e) {
      setNotice(`Inspect failed: ${e.message}`);
    }
  }, [cwd]);

  useEffect(() => { inspect(); }, [inspect]);

  const writeExample = async () => {
    const r = await fetch('/env-template-api/write-example', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cwd: cwd.trim() || undefined }),
    }).then((x) => x.json());
    setNotice(r.ok ? `Wrote ${r.written} (${r.sensitiveCount} secrets masked)` : `Error: ${r.error}`);
  };

  const copyTemplate = async () => {
    if (!data?.exampleTemplate) return;
    try {
      await navigator.clipboard.writeText(data.exampleTemplate);
      setNotice('Copied safe .env.example template.');
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="etg-panel">
      <div className="etg-head">
        <strong>.env Template Gen</strong>
        <div className="etg-row">
          <button type="button" onClick={inspect}>Scan</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="etg-row" style={{ marginBottom: 8 }}>
        <input className="etg-input" value={cwd} onChange={(e) => setCwd(e.target.value)} placeholder="Workspace directory containing .env (blank = cwd)" />
      </div>

      {!data?.ok ? (
        <p className="etg-muted">{data?.error || 'No .env file found in workspace.'}</p>
      ) : (
        <>
          <div className="etg-meta">
            Keys: <b>{data.uniqueKeys}</b> · Masked secrets: <b>{data.sensitiveCount}</b> · Duplicates: <b>{data.duplicates.length}</b>
          </div>
          {data.duplicates.length > 0 && (
            <div className="etg-warn">
              Duplicate keys: {data.duplicates.map((d) => `${d.key} (L${d.firstLine}, L${d.dupLine})`).join(', ')}
            </div>
          )}
          <pre className="etg-pre">{data.exampleTemplate}</pre>
          <div className="etg-row" style={{ marginTop: 8 }}>
            <button type="button" className="etg-primary" onClick={copyTemplate}>Copy .env.example</button>
            <button type="button" onClick={writeExample}>Write .env.example to Disk</button>
          </div>
        </>
      )}
      {notice && <div className="etg-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="etg-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="etg-modal"><EnvGenPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="etg-tbtn" title=".env Template Generator" aria-label=".env Template Generator" onClick={onOpen}>
      <LockDocIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __ETG_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'env-template-gen: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => '.env Gen',
      guide: [{ id: 'env-template-gen', order: 35, title: () => '.env Template Gen', description: () => 'Zero-leak .env structure auditor & safe .env.example generator', icon: LockDocIcon }],
    });
  }, 'env-template-gen: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <EnvGenPanel />,
  )), 'env-template-gen: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'env-template-gen-modal', order: 57, inject: () => ({ store }) },
    ModalHost,
  )), 'env-template-gen: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'env-template-gen-trigger', order: 66, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'env-template-gen: trigger');
}

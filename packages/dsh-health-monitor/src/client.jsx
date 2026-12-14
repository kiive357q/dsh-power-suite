import React, { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

const PLUGIN_ID = 'dsh-health-monitor';
const TAB_KIND = 'health-monitor';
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

function PulseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
    </svg>
  );
}

function HealthPanel({ onClose }) {
  const [data, setData] = useState(null);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const check = useCallback(async () => {
    setBusy(true);
    try {
      const r = await fetch('/health-monitor-api/check').then((x) => x.json());
      setData(r);
    } catch (e) {
      setNotice(`Check failed: ${e.message}`);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    check();
    const id = setInterval(check, 8000);
    return () => clearInterval(id);
  }, [check]);

  const addTarget = async (e) => {
    e.preventDefault();
    if (!url.trim()) return;
    const r = await fetch('/health-monitor-api/targets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name.trim() || url.trim(), url: url.trim() }),
    }).then((x) => x.json());
    if (r.ok) {
      setName('');
      setUrl('');
      setNotice(`Added "${r.target.name}"`);
      check();
    } else {
      setNotice(r.error || 'Add failed');
    }
  };

  const delTarget = async (id) => {
    await fetch(`/health-monitor-api/targets?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    check();
  };

  return (
    <div className="hm-panel">
      <div className="hm-head">
        <strong>Health Monitor {data ? `(${data.onlineCount}/${data.total})` : ''}</strong>
        <div className="hm-row">
          <button type="button" className="hm-primary" disabled={busy} onClick={check}>{busy ? '...' : 'Probe All'}</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <form className="hm-form" onSubmit={addTarget}>
        <input className="hm-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Service name" />
        <div className="hm-row">
          <input className="hm-input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="http://127.0.0.1:8080/health" />
          <button type="submit">Add</button>
        </div>
      </form>

      <div className="hm-list">
        {(data?.results || []).map((r) => (
          <div key={r.id} className={`hm-card ${r.online ? 'up' : 'down'}`}>
            <div className="hm-row" style={{ justifyContent: 'space-between' }}>
              <span><i className={`hm-dot ${r.online ? 'up' : 'down'}`} /> <strong>{r.name}</strong></span>
              <div className="hm-row">
                <small>{r.online ? `HTTP ${r.status}` : (r.error || `HTTP ${r.status}`)} · {r.latencyMs}ms</small>
                <button type="button" className="hm-x" onClick={() => delTarget(r.id)}>×</button>
              </div>
            </div>
            <code className="hm-url">{r.url}</code>
          </div>
        ))}
      </div>
      {notice && <div className="hm-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="hm-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="hm-modal"><HealthPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="hm-tbtn" title="Service Health Monitor" aria-label="Health Monitor" onClick={onOpen}>
      <PulseIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __HMON_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'health-monitor: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Health',
      guide: [{ id: 'health-monitor', order: 31, title: () => 'Health Monitor', description: () => 'Concurrent local dev & AI endpoint HTTP health monitor', icon: PulseIcon }],
    });
  }, 'health-monitor: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <HealthPanel />,
  )), 'health-monitor: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'health-monitor-modal', order: 53, inject: () => ({ store }) },
    ModalHost,
  )), 'health-monitor: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'health-monitor-trigger', order: 70, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'health-monitor: trigger');
}

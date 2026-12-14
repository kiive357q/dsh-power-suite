import React, { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

const PLUGIN_ID = 'dsh-log-tailer';
const TAB_KIND = 'log-tailer';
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

function LogIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 6h16M4 12h16M4 18h10" />
    </svg>
  );
}

function LogPanel({ onClose }) {
  const [file, setFile] = useState('');
  const [level, setLevel] = useState('all');
  const [query, setQuery] = useState('');
  const [follow, setFollow] = useState(false);
  const [data, setData] = useState(null);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    if (!file.trim()) return;
    try {
      const qs = new URLSearchParams({ file: file.trim(), level, q: query, lines: '150' });
      const r = await fetch(`/log-tailer-api/tail?${qs}`).then((x) => x.json());
      setData(r);
    } catch (e) {
      setNotice(`Error: ${e.message}`);
    }
  }, [file, level, query]);

  useEffect(() => {
    if (!follow || !file.trim()) return undefined;
    const id = setInterval(load, 2000);
    return () => clearInterval(id);
  }, [follow, file, load]);

  const copyErrors = async () => {
    const lines = (data?.entries || []).map((e) => e.text).join('\n');
    if (!lines) return;
    try {
      await navigator.clipboard.writeText(lines);
      setNotice(`Copied ${data.entries.length} redacted line(s).`);
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="lgt-panel">
      <div className="lgt-head">
        <strong>Log Tailer</strong>
        <div className="lgt-row">
          <label className="lgt-follow"><input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} /> Live 2s</label>
          <button type="button" onClick={copyErrors}>Copy Visible</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="lgt-row" style={{ marginBottom: 6 }}>
        <input className="lgt-input" value={file} onChange={(e) => setFile(e.target.value)} placeholder="Absolute path to .log or .jsonl file..." />
        <button type="button" className="lgt-primary" onClick={load}>Tail</button>
      </div>

      <div className="lgt-row" style={{ marginBottom: 8 }}>
        <select value={level} onChange={(e) => setLevel(e.target.value)}>
          <option value="all">All Levels</option>
          <option value="error">ERROR ({data?.counts?.error ?? 0})</option>
          <option value="warn">WARN ({data?.counts?.warn ?? 0})</option>
          <option value="info">INFO ({data?.counts?.info ?? 0})</option>
          <option value="debug">DEBUG ({data?.counts?.debug ?? 0})</option>
        </select>
        <input className="lgt-input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter keyword..." />
      </div>

      {data && !data.ok && <div className="lgt-err">{data.error}</div>}
      {data?.ok && (
        <div className="lgt-box">
          {!data.entries.length && <div className="lgt-muted">No matching log lines.</div>}
          {data.entries.map((e, i) => (
            <div key={i} className={`lgt-line lgt-${e.level}`}>{e.text}</div>
          ))}
        </div>
      )}
      {notice && <div className="lgt-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="lgt-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="lgt-modal"><LogPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="lgt-tbtn" title="Log Tailer" aria-label="Log Tailer" onClick={onOpen}>
      <LogIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __LGT_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'log-tailer: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Logs',
      guide: [{ id: 'log-tailer', order: 29, title: () => 'Log Tailer', description: () => 'O(1) tail-seek .log/.jsonl viewer with severity filter & redaction', icon: LogIcon }],
    });
  }, 'log-tailer: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <LogPanel />,
  )), 'log-tailer: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'log-tailer-modal', order: 51, inject: () => ({ store }) },
    ModalHost,
  )), 'log-tailer: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'log-tailer-trigger', order: 72, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'log-tailer: trigger');
}

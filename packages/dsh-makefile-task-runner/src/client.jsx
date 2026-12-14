import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

const PLUGIN_ID = 'dsh-makefile-task-runner';
const TAB_KIND = 'makefile-task-runner';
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

function PlayListIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="4" y1="6" x2="15" y2="6" />
      <line x1="4" y1="12" x2="15" y2="12" />
      <line x1="4" y1="18" x2="11" y2="18" />
      <polygon points="16 14 21 17 16 20 16 14" />
    </svg>
  );
}

function TasksCatalogPanel({ onClose }) {
  const [cwd, setCwd] = useState('');
  const [filter, setFilter] = useState('');
  const [data, setData] = useState({ cwd: '', tasks: [], sources: [] });
  const [err, setErr] = useState('');
  const [notice, setNotice] = useState('');

  const loadTasks = async (dir) => {
    setErr('');
    try {
      const qs = dir ? `?cwd=${encodeURIComponent(dir)}` : '';
      const resp = await fetch(`/tasks-api/discover${qs}`);
      const json = await resp.json();
      if (!json.ok) throw new Error(json.error || 'Failed to discover tasks');
      setData(json);
    } catch (e) {
      setErr(e.message);
    }
  };

  useEffect(() => { loadTasks(''); }, []);

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return data.tasks || [];
    return (data.tasks || []).filter(
      (t) => t.name.toLowerCase().includes(q) || t.source.toLowerCase().includes(q) || t.detail.toLowerCase().includes(q),
    );
  }, [data.tasks, filter]);

  const copyCmd = async (cmd) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setNotice(`Copied "${cmd}"`);
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="tsk-panel">
      <div className="tsk-head">
        <strong>Task &amp; Script Catalog</strong>
        <div className="tsk-row">
          <button type="button" className="tsk-primary" onClick={() => loadTasks(cwd)}>Scan</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="tsk-row">
        <input type="text" value={cwd} onChange={(e) => setCwd(e.target.value)} placeholder="Workspace directory (blank = default cwd)" />
        <input type="text" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter tasks..." />
      </div>

      <div className="tsk-meta">
        <span>Found: <b>{filtered.length}</b></span>
        <span>Sources: {(data.sources || []).join(', ') || 'none'}</span>
      </div>

      {err && <div className="tsk-err">{err}</div>}

      <div className="tsk-list">
        {!filtered.length ? (
          <div className="tsk-empty">No matching tasks found in workspace.</div>
        ) : (
          filtered.map((t, i) => (
            <div key={`${t.source}-${t.name}-${i}`} className="tsk-item">
              <div className="tsk-top">
                <span className="tsk-src">{t.source}</span>
                <code>{t.run}</code>
                <button type="button" onClick={() => copyCmd(t.run)}>Copy</button>
              </div>
              <small>{t.detail}</small>
            </div>
          ))
        )}
      </div>
      {notice && <div className="tsk-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="tsk-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="tsk-modal"><TasksCatalogPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="tsk-tbtn" title="Workspace Task & Script Catalog (package.json, Makefile, justfile, pyproject)" aria-label="Task Catalog" onClick={onOpen}>
      <PlayListIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __TASKS_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'makefile-task-runner: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Task Catalog',
      guide: [{ id: 'makefile-task-runner', order: 58, title: () => 'Task & Script Catalog', description: () => 'Read-only package.json, Makefile, justfile & pyproject task explorer', icon: PlayListIcon }],
    });
  }, 'makefile-task-runner: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <TasksCatalogPanel />,
  )), 'makefile-task-runner: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'makefile-task-runner-modal', order: 80, inject: () => ({ store }) },
    ModalHost,
  )), 'makefile-task-runner: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'makefile-task-runner-trigger', order: 43, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'makefile-task-runner: trigger');
}

import React, { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

const PLUGIN_ID = 'dsh-changelog-gen';
const TAB_KIND = 'changelog-gen';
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

function ReleaseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
      <line x1="7" y1="7" x2="7.01" y2="7" />
    </svg>
  );
}

function ChangelogPanel({ onClose }) {
  const [cwd, setCwd] = useState('');
  const [since, setSince] = useState('');
  const [includeChore, setIncludeChore] = useState(false);
  const [data, setData] = useState(null);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (cwd.trim()) qs.set('cwd', cwd.trim());
      if (since) qs.set('since', since);
      if (includeChore) qs.set('includeChore', '1');
      const r = await fetch(`/changelog-api/generate?${qs}`).then((x) => x.json());
      setData(r);
    } catch (e) {
      setNotice(`Load error: ${e.message}`);
    }
  }, [cwd, since, includeChore]);

  useEffect(() => { load(); }, [load]);

  const copyMd = async () => {
    if (!data?.markdown) return;
    try {
      await navigator.clipboard.writeText(data.markdown);
      setNotice(`Copied ${data.semver?.next || 'changelog'} Markdown.`);
    } catch {
      setNotice('Clipboard unavailable; copy directly from box.');
    }
  };

  return (
    <div className="clg-panel">
      <div className="clg-head">
        <strong>Changelog Generator</strong>
        <div className="clg-row">
          <button type="button" onClick={load}>Refresh</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="clg-row" style={{ marginBottom: 8 }}>
        <input className="clg-input" placeholder="Repo path (blank = current cwd)" value={cwd} onChange={(e) => setCwd(e.target.value)} />
        <select value={since} onChange={(e) => setSince(e.target.value)}>
          <option value="">Auto (Latest Tag)</option>
          {(data?.tags || []).map((tag) => <option key={tag} value={tag}>{tag}</option>)}
        </select>
      </div>

      <label className="clg-check">
        <input type="checkbox" checked={includeChore} onChange={(e) => setIncludeChore(e.target.checked)} />
        <span>Include chore / ci / style commits</span>
      </label>

      {!data?.ok ? (
        <p className="clg-muted">{data?.error || 'Not inside a Git repository.'}</p>
      ) : (
        <>
          <div className="clg-banner">
            <div>
              <small>Recommended Next Release</small>
              <div><strong>{data.semver.next}</strong> <span className="clg-pill">{data.semver.bump}</span></div>
            </div>
            <button type="button" className="clg-primary" onClick={copyMd}>Copy Markdown</button>
          </div>
          <div className="clg-muted" style={{ marginBottom: 6 }}>
            {data.semver.reason} ({data.commitCount} commits in <code>{data.range}</code>)
          </div>
          <pre className="clg-pre">{data.markdown}</pre>
        </>
      )}
      {notice && <div className="clg-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="clg-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="clg-modal"><ChangelogPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="clg-tbtn" title="Changelog & Semver Generator" aria-label="Changelog Generator" onClick={onOpen}>
      <ReleaseIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __CLG_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'changelog-gen: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Changelog',
      guide: [{ id: 'changelog-gen', order: 96, title: () => 'Changelog Generator', description: () => 'Conventional Commits parser, Semver bumper & release notes builder', icon: ReleaseIcon }],
    });
  }, 'changelog-gen: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <ChangelogPanel />,
  )), 'changelog-gen: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'changelog-gen-modal', order: 118, inject: () => ({ store }) },
    ModalHost,
  )), 'changelog-gen: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'changelog-gen-trigger', order: 5, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'changelog-gen: trigger');
}

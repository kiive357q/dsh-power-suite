import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { computeBumps, evaluateVersions } from './semver-core.mjs';

const PLUGIN_ID = 'dsh-semver-range-lab';
const TAB_KIND = 'semver-range-lab';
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

function TagIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
      <circle cx="7" cy="7" r="1.4" fill="currentColor" />
    </svg>
  );
}

function SemverPanel({ onClose }) {
  const [range, setRange] = useState('>=0.2.2-rc.5 <0.3.0');
  const [versionsText, setVersionsText] = useState('0.2.1\n0.2.2-rc.4\n0.2.2-rc.5\n0.2.2\n0.2.9\n0.3.0-alpha.1\n0.3.0');
  const [includePre, setIncludePre] = useState(false);

  const evalRes = useMemo(
    () => evaluateVersions(versionsText.split(/[\r\n,]+/), range, { includePrerelease: includePre }),
    [versionsText, range, includePre],
  );
  const bumps = useMemo(() => computeBumps(evalRes.maxSatisfying || '0.2.2'), [evalRes.maxSatisfying]);

  return (
    <div className="sv-panel">
      <div className="sv-head">
        <strong>SemVer Range Lab</strong>
        <div className="sv-row">
          <label className="sv-chk">
            <input type="checkbox" checked={includePre} onChange={(e) => setIncludePre(e.target.checked)} />
            includePrerelease
          </label>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <input
        type="text"
        className="sv-input"
        value={range}
        onChange={(e) => setRange(e.target.value)}
        placeholder="e.g. ^1.4.0 || ~2.1.0"
        spellCheck={false}
      />

      <textarea rows={5} value={versionsText} onChange={(e) => setVersionsText(e.target.value)} spellCheck={false} />

      <div className="sv-stats">
        <span>Matched: <b>{evalRes.matchedCount}/{evalRes.rows.length}</b></span>
        <span>Max Satisfying: <code>{evalRes.maxSatisfying ?? 'none'}</code></span>
      </div>

      <div className="sv-list">
        {evalRes.rows.map((r) => (
          <div key={r.version} className={`sv-item ${r.matches ? 'is-ok' : 'is-no'}`}>
            <code>{r.version}</code>
            <span>{r.matches ? 'MATCH' : 'NO'}</span>
          </div>
        ))}
      </div>

      {bumps && (
        <div className="sv-bumps">
          <span>Bumps from <code>{bumps.current}</code>:</span>
          <code>patch {bumps.patch}</code>
          <code>minor {bumps.minor}</code>
          <code>major {bumps.major}</code>
        </div>
      )}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="sv-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="sv-modal"><SemverPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="sv-tbtn" title="Offline SemVer 2.0.0 Range Evaluator & Sorter" aria-label="SemVer Lab" onClick={onOpen}>
      <TagIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __SEMVER_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'semver-range-lab: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'SemVer Lab',
      guide: [{ id: 'semver-range-lab', order: 51, title: () => 'SemVer Range Lab', description: () => 'SemVer 2.0.0 ^/~/hyphen/OR range evaluator, sorter & bump preview', icon: TagIcon }],
    });
  }, 'semver-range-lab: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <SemverPanel />,
  )), 'semver-range-lab: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'semver-range-lab-modal', order: 73, inject: () => ({ store }) },
    ModalHost,
  )), 'semver-range-lab: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'semver-range-lab-trigger', order: 50, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'semver-range-lab: trigger');
}

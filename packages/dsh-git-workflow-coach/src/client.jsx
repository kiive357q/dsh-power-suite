import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { buildBranchName, buildPrMarkdown, COMMIT_TYPES, lintConventionalCommit } from './gitcoach-core.mjs';

const PLUGIN_ID = 'dsh-git-workflow-coach';
const TAB_KIND = 'git-workflow-coach';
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

function BranchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="6" y1="3" x2="6" y2="15" />
      <circle cx="18" cy="6" r="3" />
      <circle cx="6" cy="18" r="3" />
      <path d="M18 9a9 9 0 0 1-9 9" />
    </svg>
  );
}

function GitCoachPanel({ onClose }) {
  const [type, setType] = useState('feat');
  const [ticket, setTicket] = useState('CORE-108');
  const [title, setTitle] = useState('add streaming token budget guard');
  const [commitMsg, setCommitMsg] = useState('feat(gateway): add streaming token budget guard');
  const [notice, setNotice] = useState('');

  const branch = useMemo(() => buildBranchName({ type, ticket, title }), [type, ticket, title]);
  const lint = useMemo(() => lintConventionalCommit(commitMsg), [commitMsg]);
  const prMd = useMemo(() => buildPrMarkdown({ title, ticket, summary: title }), [title, ticket]);

  const copy = async (txt, label) => {
    try {
      await navigator.clipboard.writeText(txt);
      setNotice(`Copied ${label}.`);
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="gch-panel">
      <div className="gch-head">
        <strong>Git Workflow Coach</strong>
        <div className="gch-row">
          <button type="button" onClick={() => copy(branch.checkoutCmd, 'git switch command')}>Copy Branch</button>
          <button type="button" className="gch-primary" onClick={() => copy(prMd, 'PR Markdown')}>Copy PR</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="gch-row">
        <select value={type} onChange={(e) => setType(e.target.value)}>
          {COMMIT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <input type="text" className="gch-sm" value={ticket} onChange={(e) => setTicket(e.target.value)} placeholder="Ticket ID" />
        <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Short task title" />
      </div>

      <code className="gch-code">{branch.checkoutCmd}</code>

      <textarea rows={3} value={commitMsg} onChange={(e) => setCommitMsg(e.target.value)} placeholder="Conventional Commit message..." spellCheck={false} />
      {lint.valid ? (
        <div className="gch-ok">Valid Conventional Commit ({commitMsg.split(/\r?\n/)[0].length}/72 chars)</div>
      ) : (
        <div className="gch-warn">{lint.issues.join(' · ')}</div>
      )}

      <pre className="gch-pre">{prMd}</pre>
      {notice && <div className="gch-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="gch-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="gch-modal"><GitCoachPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="gch-tbtn" title="Git Branch Slugger, Commit Linter & PR Checklist Builder" aria-label="Git Coach" onClick={onOpen}>
      <BranchIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __GCOACH_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'git-workflow-coach: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Git Coach',
      guide: [{ id: 'git-workflow-coach', order: 78, title: () => 'Git Workflow Coach', description: () => 'Branch slugger, Conventional Commit 1.0.0 linter & PR checklist builder', icon: BranchIcon }],
    });
  }, 'git-workflow-coach: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <GitCoachPanel />,
  )), 'git-workflow-coach: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'git-workflow-coach-modal', order: 100, inject: () => ({ store }) },
    ModalHost,
  )), 'git-workflow-coach: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'git-workflow-coach-trigger', order: 23, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'git-workflow-coach: trigger');
}

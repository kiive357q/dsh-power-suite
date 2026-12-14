import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { auditWorkflowYaml } from './gha-core.mjs';

const PLUGIN_ID = 'dsh-github-actions-linter';
const TAB_KIND = 'github-actions-linter';
export const inject = ['slots'];

const SAMPLE_WF = `name: CI
on: [pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: echo "Title: \${{ github.event.pull_request.title }}"`;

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

function WorkflowIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="6" cy="6" r="2.5" />
      <circle cx="18" cy="6" r="2.5" />
      <circle cx="12" cy="18" r="2.5" />
      <path d="M8.5 6h7M7.5 8.2L10.8 15.8M16.5 8.2L13.2 15.8" />
    </svg>
  );
}

function GhaAuditPanel({ onClose }) {
  const [yaml, setYaml] = useState(SAMPLE_WF);
  const res = useMemo(() => auditWorkflowYaml(yaml), [yaml]);

  return (
    <div className="gha-panel">
      <div className="gha-head">
        <strong>Actions Workflow Auditor</strong>
        <div className="gha-row">
          <span className="gha-badge">Grade {res.grade} ({res.score}/100)</span>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <textarea rows={9} value={yaml} onChange={(e) => setYaml(e.target.value)} spellCheck={false} />

      <div className="gha-list">
        {!res.findings.length ? (
          <div className="gha-ok">All GitHub Actions supply-chain and reliability checks passed.</div>
        ) : (
          res.findings.map((f, i) => (
            <div key={i} className={`gha-item sev-${f.severity}`}>
              <b>{f.severity.toUpperCase()}</b> <code>{f.rule}</code>
              {f.line ? <span>L{f.line}</span> : null}
              <span>{f.message}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="gha-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="gha-modal"><GhaAuditPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="gha-tbtn" title="Offline GitHub Actions Security & Supply-Chain Linter" aria-label="Actions Linter" onClick={onOpen}>
      <WorkflowIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __GHA_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'github-actions-linter: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Actions Audit',
      guide: [{ id: 'github-actions-linter', order: 72, title: () => 'Actions Workflow Auditor', description: () => 'Script injection, pwn-request, SHA pinning & permissions static auditor', icon: WorkflowIcon }],
    });
  }, 'github-actions-linter: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <GhaAuditPanel />,
  )), 'github-actions-linter: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'github-actions-linter-modal', order: 94, inject: () => ({ store }) },
    ModalHost,
  )), 'github-actions-linter: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'github-actions-linter-trigger', order: 29, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'github-actions-linter: trigger');
}

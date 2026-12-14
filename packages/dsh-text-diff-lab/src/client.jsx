import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { diffLines, formatUnifiedPatch } from './diff-core.mjs';

const PLUGIN_ID = 'dsh-text-diff-lab';
const TAB_KIND = 'text-diff-lab';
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

function CompareIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="7" height="16" rx="1" />
      <rect x="14" y="4" width="7" height="16" rx="1" />
    </svg>
  );
}

function TextDiffPanel({ onClose }) {
  const [left, setLeft] = useState('mode=balanced\nport=4000\ncache=true');
  const [right, setRight] = useState('mode=strict\nport=4000\ncache=true\naudit=jsonl');
  const [ignoreWs, setIgnoreWs] = useState(false);
  const [onlyChanges, setOnlyChanges] = useState(false);
  const [notice, setNotice] = useState('');

  const diff = useMemo(() => diffLines(left, right, { ignoreWhitespace: ignoreWs }), [left, right, ignoreWs]);
  const visibleOps = onlyChanges ? diff.ops.filter((o) => o.type !== 'eq') : diff.ops;

  const copyPatch = async () => {
    try {
      await navigator.clipboard.writeText(formatUnifiedPatch(diff));
      setNotice('Copied unified diff patch.');
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="tdl-panel">
      <div className="tdl-head">
        <strong>Text Diff Lab</strong>
        <div className="tdl-row">
          <button type="button" className="tdl-primary" onClick={copyPatch}>Copy Patch</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="tdl-grid2">
        <textarea rows={5} value={left} onChange={(e) => setLeft(e.target.value)} placeholder="Original text..." />
        <textarea rows={5} value={right} onChange={(e) => setRight(e.target.value)} placeholder="Modified text..." />
      </div>

      <div className="tdl-row" style={{ justifyContent: 'space-between', margin: '6px 0' }}>
        <div className="tdl-row">
          <label><input type="checkbox" checked={ignoreWs} onChange={(e) => setIgnoreWs(e.target.checked)} /> Ignore WS</label>
          <label><input type="checkbox" checked={onlyChanges} onChange={(e) => setOnlyChanges(e.target.checked)} /> Changes Only</label>
        </div>
        <small>
          <b>{diff.similarityPct}%</b> match · <span className="tdl-add">+{diff.additions}</span> <span className="tdl-del">-{diff.deletions}</span>
        </small>
      </div>

      <div className="tdl-out">
        {visibleOps.map((op, i) => (
          <div key={i} className={`tdl-line tdl-${op.type}`}>
            <span className="tdl-ln">{op.leftLn ?? ''}</span>
            <span className="tdl-ln">{op.rightLn ?? ''}</span>
            <code>{op.type === 'add' ? '+' : op.type === 'del' ? '-' : ' '}{op.text}</code>
          </div>
        ))}
      </div>
      {notice && <div className="tdl-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="tdl-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="tdl-modal"><TextDiffPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="tdl-tbtn" title="Text Diff Lab" aria-label="Text Diff Lab" onClick={onOpen}>
      <CompareIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __TDL_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'text-diff-lab: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Text Diff',
      guide: [{ id: 'text-diff-lab', order: 34, title: () => 'Text Diff Lab', description: () => 'Zero-Git LCS text & file comparator with similarity & patch export', icon: CompareIcon }],
    });
  }, 'text-diff-lab: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <TextDiffPanel />,
  )), 'text-diff-lab: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'text-diff-lab-modal', order: 56, inject: () => ({ store }) },
    ModalHost,
  )), 'text-diff-lab: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'text-diff-lab-trigger', order: 67, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'text-diff-lab: trigger');
}

import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { auditPythonDeps } from './pydep-core.mjs';

const PLUGIN_ID = 'dsh-python-dep-auditor';
const TAB_KIND = 'python-dep-auditor';
export const inject = ['slots'];

const SAMPLE_REQ = `--extra-index-url https://internal.corp.test/simple
fastapi==0.115.6
httpx>=0.28.0
pydantic_core==2.27.2
pydantic-core==2.27.1
numpy`;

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

function PyPkgIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3c-4 0-4 2-4 3v2h4v1H6c-2 0-3 1.5-3 4s1 4 3 4h2v-2c0-1.5 1-3 3-3h5c1.5 0 2-1 2-2.5V6c0-2-2-3-6-3z" />
      <path d="M12 21c4 0 4-2 4-3v-2h-4v-1h6c2 0 3-1.5 3-4s-1-4-3-4h-2v2c0 1.5-1 3-3 3H8c-1.5 0-2 1-2 2.5V18c0 2 2 3 6 3z" />
    </svg>
  );
}

function PyDepsPanel({ onClose }) {
  const [text, setText] = useState(SAMPLE_REQ);
  const [notice, setNotice] = useState('');
  const res = useMemo(() => auditPythonDeps(text), [text]);

  const copyText = async (val, label) => {
    try {
      await navigator.clipboard.writeText(val);
      setNotice(`Copied ${label}.`);
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="pyd-panel">
      <div className="pyd-head">
        <strong>Python Deps Auditor</strong>
        <div className="pyd-row">
          <span className="pyd-badge">{res.score}/100 · {res.pinnedCount}/{res.totalPackages} pinned</span>
          <button type="button" onClick={() => copyText(res.sortedReqs, 'sorted requirements')}>Copy Sorted</button>
          <button type="button" className="pyd-primary" onClick={() => copyText(res.uvCmd, 'uv add command')}>Copy uv</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <textarea rows={7} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />

      <div className="pyd-list">
        {!res.findings.length ? (
          <div className="pyd-ok">Clean, reproducible Python dependency manifest!</div>
        ) : (
          res.findings.map((f, i) => (
            <div key={i} className={`pyd-item sev-${f.severity}`}>
              <b>{f.severity.toUpperCase()}</b> <code>{f.rule}</code>
              {f.line ? <span>L{f.line}</span> : null}
              <span>{f.message}</span>
            </div>
          ))
        )}
      </div>
      {notice && <div className="pyd-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="pyd-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="pyd-modal"><PyDepsPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="pyd-tbtn" title="Python requirements.txt & pyproject.toml Auditor" aria-label="Python Deps" onClick={onOpen}>
      <PyPkgIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __PYDEP_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'python-dep-auditor: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Python Deps',
      guide: [{ id: 'python-dep-auditor', order: 76, title: () => 'Python Deps Auditor', description: () => 'PEP 508/503 pinning, duplicate & extra-index-url supply-chain auditor', icon: PyPkgIcon }],
    });
  }, 'python-dep-auditor: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <PyDepsPanel />,
  )), 'python-dep-auditor: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'python-dep-auditor-modal', order: 98, inject: () => ({ store }) },
    ModalHost,
  )), 'python-dep-auditor: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'python-dep-auditor-trigger', order: 25, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'python-dep-auditor: trigger');
}

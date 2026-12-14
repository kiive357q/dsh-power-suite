import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { analyzeSourceHealth } from './health-core.mjs';

const PLUGIN_ID = 'dsh-ast-complexity-scanner';
const TAB_KIND = 'ast-complexity-scanner';
export const inject = ['slots'];

const SAMPLE_CODE = `// TODO: split retry policy into dedicated module
export async function dispatch(req, opts) {
  if (!req || !req.payload) {
    return { ok: false };
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    if (opts?.strict && req.retries > 0) {
      return { ok: true, attempt };
    }
  }
  return { ok: true };
}`;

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

function PulseCodeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
    </svg>
  );
}

function CodeHealthPanel({ onClose }) {
  const [code, setCode] = useState(SAMPLE_CODE);
  const [filename, setFilename] = useState('router.ts');
  const res = useMemo(() => analyzeSourceHealth(code, filename), [code, filename]);

  return (
    <div className="hlh-panel">
      <div className="hlh-head">
        <strong>Code Complexity &amp; Debt</strong>
        <div className="hlh-row">
          <span className={`hlh-badge r-${res.risk}`}>{res.risk.toUpperCase()} RISK</span>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <input type="text" value={filename} onChange={(e) => setFilename(e.target.value)} placeholder="Filename (e.g. app.py or router.ts)" />
      <textarea rows={7} value={code} onChange={(e) => setCode(e.target.value)} spellCheck={false} />

      <div className="hlh-grid">
        <div><span>SLOC</span><b>{res.sloc}</b></div>
        <div><span>Comments</span><b>{res.commentLines}</b></div>
        <div><span>Complexity</span><b>{res.cyclomaticComplexity}</b></div>
        <div><span>Avg / Fn</span><b>{res.avgComplexityPerFn}</b></div>
        <div><span>Max Nesting</span><b>{res.maxNesting}</b></div>
        <div><span>TODO/FIXME</span><b>{res.debtCount}</b></div>
      </div>

      {res.debtMarkers.length > 0 && (
        <div className="hlh-list">
          {res.debtMarkers.map((d, i) => (
            <div key={i} className="hlh-item"><code>L{d.line}</code> <b>{d.tag}</b> <span>{d.note}</span></div>
          ))}
        </div>
      )}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="hlh-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="hlh-modal"><CodeHealthPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="hlh-tbtn" title="Cyclomatic Complexity, Nesting & Tech-Debt Scanner" aria-label="Code Health" onClick={onOpen}>
      <PulseCodeIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __HEALTH_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'ast-complexity-scanner: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Code Health',
      guide: [{ id: 'ast-complexity-scanner', order: 89, title: () => 'Code Complexity Scanner', description: () => 'Cyclomatic complexity, nesting depth, SLOC & TODO/FIXME debt scanner', icon: PulseCodeIcon }],
    });
  }, 'ast-complexity-scanner: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <CodeHealthPanel />,
  )), 'ast-complexity-scanner: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'ast-complexity-scanner-modal', order: 111, inject: () => ({ store }) },
    ModalHost,
  )), 'ast-complexity-scanner: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'ast-complexity-scanner-trigger', order: 12, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'ast-complexity-scanner: trigger');
}

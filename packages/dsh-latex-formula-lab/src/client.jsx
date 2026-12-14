import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { LATEX_SNIPPETS, lintLatexMath } from './latex-core.mjs';

const PLUGIN_ID = 'dsh-latex-formula-lab';
const TAB_KIND = 'latex-formula-lab';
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

function FormulaIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 19h4l4-14h8" />
      <path d="M13 11l6 6M19 11l-6 6" />
    </svg>
  );
}

function LatexLabPanel({ onClose }) {
  const [src, setSrc] = useState(LATEX_SNIPPETS[1].code);
  const [notice, setNotice] = useState('');
  const lint = useMemo(() => lintLatexMath(src), [src]);

  const copyOut = async () => {
    try {
      await navigator.clipboard.writeText(`$$\n${src}\n$$`);
      setNotice('Copied $$...$$ display formula.');
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="ltx-panel">
      <div className="ltx-head">
        <strong>LaTeX Formula Lab</strong>
        <div className="ltx-row">
          <button type="button" className="ltx-primary" onClick={copyOut}>Copy $$</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="ltx-chips">
        {LATEX_SNIPPETS.map((s) => (
          <button key={s.label} type="button" onClick={() => setSrc(s.code)}>{s.label}</button>
        ))}
      </div>

      <textarea rows={6} value={src} onChange={(e) => setSrc(e.target.value)} spellCheck={false} />

      {!lint.issueCount ? (
        <div className="ltx-ok">Balanced braces, environments, and delimiters.</div>
      ) : (
        <div className="ltx-list">
          {lint.issues.map((x, i) => (
            <div key={i} className={`ltx-item sev-${x.severity}`}>
              <b>{x.severity.toUpperCase()}</b> <code>{x.rule}</code> <span>L{x.line}: {x.message}</span>
            </div>
          ))}
        </div>
      )}
      {notice && <div className="ltx-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="ltx-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="ltx-modal"><LatexLabPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="ltx-tbtn" title="LaTeX & Markdown-Math Linter & Macro Templates" aria-label="LaTeX Lab" onClick={onOpen}>
      <FormulaIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __LATEX_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'latex-formula-lab: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'LaTeX Lab',
      guide: [{ id: 'latex-formula-lab', order: 80, title: () => 'LaTeX Formula Lab', description: () => 'LaTeX brace/environment/left-right linter & ML math templates', icon: FormulaIcon }],
    });
  }, 'latex-formula-lab: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <LatexLabPanel />,
  )), 'latex-formula-lab: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'latex-formula-lab-modal', order: 102, inject: () => ({ store }) },
    ModalHost,
  )), 'latex-formula-lab: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'latex-formula-lab-trigger', order: 21, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'latex-formula-lab: trigger');
}

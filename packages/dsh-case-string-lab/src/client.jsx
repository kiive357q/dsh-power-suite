import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { convertAllCases, transformLines } from './case-core.mjs';

const PLUGIN_ID = 'dsh-case-string-lab';
const TAB_KIND = 'case-string-lab';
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

function TextCaseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 18L9 6l5 12M6 14h6" />
      <path d="M16 14.5c0-1.4 1.1-2.5 2.5-2.5s2.5 1.1 2.5 2.5V18h-2.5a2.5 2.5 0 0 1 0-5" />
    </svg>
  );
}

function CaseStringPanel({ onClose }) {
  const [tab, setTab] = useState('case');
  const [ident, setIdent] = useState('HTTPResponseParserV2');
  const [linesText, setLinesText] = useState('beta\nalpha\nbeta\n  gamma  \n\nalpha');
  const [sort, setSort] = useState('asc');
  const [dedupe, setDedupe] = useState(true);
  const [notice, setNotice] = useState('');

  const cases = useMemo(() => convertAllCases(ident), [ident]);
  const lineRes = useMemo(() => transformLines(linesText, { sort, dedupe }), [linesText, sort, dedupe]);

  const copyVal = async (val, label) => {
    try {
      await navigator.clipboard.writeText(val);
      setNotice(`Copied ${label}.`);
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="cas-panel">
      <div className="cas-head">
        <strong>Case &amp; String Lab</strong>
        <div className="cas-row">
          <button type="button" className={tab === 'case' ? 'cas-primary' : ''} onClick={() => setTab('case')}>Cases</button>
          <button type="button" className={tab === 'lines' ? 'cas-primary' : ''} onClick={() => setTab('lines')}>Lines</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      {tab === 'case' ? (
        <>
          <input type="text" value={ident} onChange={(e) => setIdent(e.target.value)} placeholder="Type any identifier..." spellCheck={false} />
          <div className="cas-list">
            {Object.entries(cases).filter(([k]) => k !== 'words').map(([k, v]) => (
              <div key={k} className="cas-item">
                <span>{k}</span>
                <code>{v}</code>
                <button type="button" onClick={() => copyVal(v, k)}>Copy</button>
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          <textarea rows={5} value={linesText} onChange={(e) => setLinesText(e.target.value)} spellCheck={false} />
          <div className="cas-row">
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="none">No Sort</option>
              <option value="asc">Sort A→Z</option>
              <option value="desc">Sort Z→A</option>
              <option value="len">Sort Length</option>
            </select>
            <label className="cas-chk">
              <input type="checkbox" checked={dedupe} onChange={(e) => setDedupe(e.target.checked)} />
              Deduplicate
            </label>
            <span className="cas-meta">{lineRes.finalCount} lines (removed {lineRes.removed})</span>
            <button type="button" className="cas-primary" onClick={() => copyVal(lineRes.output, 'cleaned lines')}>Copy</button>
          </div>
          <pre className="cas-pre">{lineRes.output}</pre>
        </>
      )}
      {notice && <div className="cas-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="cas-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="cas-modal"><CaseStringPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="cas-tbtn" title="Identifier Case Converter & Multiline Deduper" aria-label="Case Lab" onClick={onOpen}>
      <TextCaseIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __CASE_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'case-string-lab: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Case Lab',
      guide: [{ id: 'case-string-lab', order: 64, title: () => 'Case & String Lab', description: () => 'camel/Pascal/snake/kebab converter & multiline sort/dedupe tool', icon: TextCaseIcon }],
    });
  }, 'case-string-lab: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <CaseStringPanel />,
  )), 'case-string-lab: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'case-string-lab-modal', order: 86, inject: () => ({ store }) },
    ModalHost,
  )), 'case-string-lab: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'case-string-lab-trigger', order: 37, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'case-string-lab: trigger');
}

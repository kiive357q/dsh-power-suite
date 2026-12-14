import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { formatMarkdownTable, parseMarkdownTable, sortTableRows, tableToJson, tableToLatexBooktabs } from './mdtbl-core.mjs';

const PLUGIN_ID = 'dsh-markdown-table-lab';
const TAB_KIND = 'markdown-table-lab';
export const inject = ['slots'];

const SAMPLE_MD = `| Model | Params | Accuracy (%) | Latency (ms) |
| :--- | :---: | ---: | ---: |
| Model_A | 7B | 84.2 | 18.5 |
| 模型_B | 14B | 91.7 | 31.2 |
| Model_C | 32B | 94.5 | 54.0 |`;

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

function TableGridIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <line x1="3" y1="10" x2="21" y2="10" />
      <line x1="3" y1="15" x2="21" y2="15" />
      <line x1="9" y1="4" x2="9" y2="20" />
      <line x1="15" y1="4" x2="15" y2="20" />
    </svg>
  );
}

function MdTablePanel({ onClose }) {
  const [md, setMd] = useState(SAMPLE_MD);
  const [format, setFormat] = useState('markdown');
  const [sortCol, setSortCol] = useState(-1);
  const [notice, setNotice] = useState('');

  const state = useMemo(() => {
    try {
      let tbl = parseMarkdownTable(md);
      if (sortCol >= 0 && sortCol < tbl.headers.length) tbl = sortTableRows(tbl, sortCol, false);
      const output = format === 'latex'
        ? tableToLatexBooktabs(tbl)
        : format === 'json'
          ? tableToJson(tbl)
          : formatMarkdownTable(tbl);
      return { ok: true, tbl, output };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }, [md, format, sortCol]);

  const copyOut = async () => {
    if (!state.ok) return;
    try {
      await navigator.clipboard.writeText(state.output);
      setNotice(`Copied ${format.toUpperCase()} table.`);
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="mdt-panel">
      <div className="mdt-head">
        <strong>Markdown Table &amp; LaTeX Lab</strong>
        <div className="mdt-row">
          <button type="button" className="mdt-primary" onClick={copyOut}>Copy</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <textarea rows={6} value={md} onChange={(e) => setMd(e.target.value)} spellCheck={false} />

      <div className="mdt-row">
        {['markdown', 'latex', 'json'].map((f) => (
          <button key={f} type="button" className={format === f ? 'mdt-primary' : ''} onClick={() => setFormat(f)}>
            {f.toUpperCase()}
          </button>
        ))}
        {state.ok && (
          <select value={sortCol} onChange={(e) => setSortCol(Number(e.target.value))}>
            <option value={-1}>Original Order</option>
            {state.tbl.headers.map((h, i) => <option key={i} value={i}>Sort desc: {h}</option>)}
          </select>
        )}
      </div>

      {!state.ok ? (
        <div className="mdt-err">{state.error}</div>
      ) : (
        <pre className="mdt-pre">{state.output}</pre>
      )}
      {notice && <div className="mdt-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="mdt-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="mdt-modal"><MdTablePanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="mdt-tbtn" title="CJK-Aligned Markdown Table & LaTeX Booktabs Converter" aria-label="Markdown Table" onClick={onOpen}>
      <TableGridIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __MDTBL_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'markdown-table-lab: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'MD Table',
      guide: [{ id: 'markdown-table-lab', order: 74, title: () => 'Markdown Table Lab', description: () => 'CJK-aligned GFM formatter, numeric sorter & LaTeX booktabs exporter', icon: TableGridIcon }],
    });
  }, 'markdown-table-lab: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <MdTablePanel />,
  )), 'markdown-table-lab: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'markdown-table-lab-modal', order: 96, inject: () => ({ store }) },
    ModalHost,
  )), 'markdown-table-lab: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'markdown-table-lab-trigger', order: 27, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'markdown-table-lab: trigger');
}

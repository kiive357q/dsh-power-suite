import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { BOX_STYLES, renderBox, renderBoxTable, renderFlow, renderPathTree } from './ascii-core.mjs';

const PLUGIN_ID = 'dsh-ascii-diagram-box';
const TAB_KIND = 'ascii-diagram-box';
export const inject = ['slots'];

const DEFAULTS = {
  box: 'DeepSeek Harness Offline Suite\nZero-CDN · Pure Local Execution',
  flow: 'Client -> Router -> Sandbox -> Response',
  tree: 'src/index.mjs\nsrc/ui/panel.jsx\nsrc/ui/theme.css\ntests/core.test.mjs',
  table: 'Plugin | Slash Cmd | Deps\ndsh-ascii-diagram-box | /ascii-box | 0\ndsh-semver-range-lab | /semver-check | 0',
};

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

function BoxIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <line x1="3" y1="10" x2="21" y2="10" />
      <line x1="9" y1="10" x2="9" y2="20" />
    </svg>
  );
}

function AsciiDiagramPanel({ onClose }) {
  const [mode, setMode] = useState('flow');
  const [style, setStyle] = useState('rounded');
  const [direction, setDirection] = useState('horizontal');
  const [title, setTitle] = useState('Architecture');
  const [input, setInput] = useState(DEFAULTS.flow);
  const [notice, setNotice] = useState('');

  const switchMode = (next) => {
    setMode(next);
    setInput(DEFAULTS[next]);
  };

  const diagram = useMemo(() => {
    if (mode === 'flow') return renderFlow(input, { style, direction });
    if (mode === 'tree') return renderPathTree(input);
    if (mode === 'table') return renderBoxTable(input, { style });
    return renderBox(input, { style, title });
  }, [mode, style, direction, title, input]);

  const copyOut = async () => {
    try {
      await navigator.clipboard.writeText(diagram);
      setNotice(`Copied ${mode} ASCII diagram.`);
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="asc-panel">
      <div className="asc-head">
        <strong>ASCII Diagram Box</strong>
        <div className="asc-row">
          <button type="button" className="asc-primary" onClick={copyOut}>Copy Diagram</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="asc-row">
        {['box', 'flow', 'tree', 'table'].map((m) => (
          <button key={m} type="button" className={mode === m ? 'asc-primary' : ''} onClick={() => switchMode(m)}>
            {m.toUpperCase()}
          </button>
        ))}
        {mode !== 'tree' && (
          <select value={style} onChange={(e) => setStyle(e.target.value)}>
            {Object.keys(BOX_STYLES).map((k) => <option key={k} value={k}>{k}</option>)}
          </select>
        )}
        {mode === 'flow' && (
          <select value={direction} onChange={(e) => setDirection(e.target.value)}>
            <option value="horizontal">horizontal</option>
            <option value="vertical">vertical</option>
          </select>
        )}
        {mode === 'box' && (
          <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Optional title" />
        )}
      </div>

      <textarea rows={4} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} />
      <pre className="asc-pre">{diagram}</pre>
      {notice && <div className="asc-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="asc-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="asc-modal"><AsciiDiagramPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="asc-tbtn" title="ASCII / Unicode Box, Flow, Tree & Table Renderer" aria-label="ASCII Box" onClick={onOpen}>
      <BoxIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __ASCII_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'ascii-diagram-box: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'ASCII Box',
      guide: [{ id: 'ascii-diagram-box', order: 54, title: () => 'ASCII Diagram Box', description: () => 'CJK-aware Unicode/ASCII banners, flow pipelines, trees & tables', icon: BoxIcon }],
    });
  }, 'ascii-diagram-box: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <AsciiDiagramPanel />,
  )), 'ascii-diagram-box: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'ascii-diagram-box-modal', order: 76, inject: () => ({ store }) },
    ModalHost,
  )), 'ascii-diagram-box: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'ascii-diagram-box-trigger', order: 47, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'ascii-diagram-box: trigger');
}

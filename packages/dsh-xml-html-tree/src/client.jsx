import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { formatXml } from './xml-core.mjs';

const PLUGIN_ID = 'dsh-xml-html-tree';
const TAB_KIND = 'xml-html-tree';
export const inject = ['slots'];

const SAMPLE_XML = `<service name="gateway" version="2.0"><endpoint path="/health" method="GET"/><routes><route id="r1">chat</route><route id="r2">embed</route></routes></service>`;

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

function CodeTagsIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="8 6 2 12 8 18" />
      <polyline points="16 6 22 12 16 18" />
      <line x1="14" y1="4" x2="10" y2="20" />
    </svg>
  );
}

function XmlTreePanel({ onClose }) {
  const [src, setSrc] = useState(SAMPLE_XML);
  const [htmlMode, setHtmlMode] = useState(false);
  const [view, setView] = useState('formatted');
  const [notice, setNotice] = useState('');

  const parsed = useMemo(() => formatXml(src, { indent: view === 'minified' ? 0 : 2, htmlMode }), [src, htmlMode, view]);
  const output = view === 'json' ? JSON.stringify(parsed.roots, null, 2) : parsed.formatted;

  const copyOut = async () => {
    try {
      await navigator.clipboard.writeText(output);
      setNotice(`Copied ${view.toUpperCase()} output.`);
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="xml-panel">
      <div className="xml-head">
        <strong>XML / HTML Tree Lab</strong>
        <div className="xml-row">
          <label className="xml-chk">
            <input type="checkbox" checked={htmlMode} onChange={(e) => setHtmlMode(e.target.checked)} />
            HTML void tags
          </label>
          <button type="button" className="xml-primary" onClick={copyOut}>Copy</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <textarea rows={5} value={src} onChange={(e) => setSrc(e.target.value)} spellCheck={false} />

      <div className="xml-stats">
        <span className={parsed.valid ? 'xml-ok' : 'xml-err'}>
          {parsed.valid ? 'Well-Formed' : `${parsed.errors.length} Error(s)`}
        </span>
        <span>Nodes: {parsed.nodeCount}</span>
        <span>Max Depth: {parsed.maxDepth}</span>
        <div className="xml-row">
          {['formatted', 'minified', 'json'].map((m) => (
            <button key={m} type="button" className={view === m ? 'xml-primary' : ''} onClick={() => setView(m)}>
              {m.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {parsed.errors.length > 0 && <div className="xml-errbox">{parsed.errors.join(' · ')}</div>}
      <pre className="xml-pre">{output}</pre>
      {notice && <div className="xml-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="xml-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="xml-modal"><XmlTreePanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="xml-tbtn" title="XML / HTML Tree Linter, Formatter & JSON Converter" aria-label="XML Tree" onClick={onOpen}>
      <CodeTagsIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __XML_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'xml-html-tree: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'XML / HTML',
      guide: [{ id: 'xml-html-tree', order: 50, title: () => 'XML / HTML Tree Lab', description: () => 'Well-formedness linter, pretty-printer, minifier & XML-to-JSON tree', icon: CodeTagsIcon }],
    });
  }, 'xml-html-tree: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <XmlTreePanel />,
  )), 'xml-html-tree: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'xml-html-tree-modal', order: 72, inject: () => ({ store }) },
    ModalHost,
  )), 'xml-html-tree: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'xml-html-tree-trigger', order: 51, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'xml-html-tree: trigger');
}

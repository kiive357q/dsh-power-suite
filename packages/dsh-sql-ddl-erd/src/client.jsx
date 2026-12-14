import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { ddlToMermaidErd, ddlToTypeScript, parseSqlDdl } from './ddl-core.mjs';

const PLUGIN_ID = 'dsh-sql-ddl-erd';
const TAB_KIND = 'sql-ddl-erd';
export const inject = ['slots'];

const SAMPLE_SQL = `CREATE TABLE users (
  id BIGSERIAL PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  active BOOLEAN NOT NULL
);

CREATE TABLE orders (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  total DECIMAL(10, 2) NOT NULL,
  note TEXT
);`;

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

function ErdIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="7" height="7" rx="1" />
      <rect x="14" y="13" width="7" height="7" rx="1" />
      <path d="M10 7.5h4.5v5.5" />
    </svg>
  );
}

function DdlErdPanel({ onClose }) {
  const [sql, setSql] = useState(SAMPLE_SQL);
  const [tab, setTab] = useState('mermaid');
  const [notice, setNotice] = useState('');

  const parsed = useMemo(() => parseSqlDdl(sql), [sql]);
  const output = useMemo(
    () => (tab === 'mermaid' ? ddlToMermaidErd(parsed) : ddlToTypeScript(parsed)),
    [parsed, tab],
  );

  const copyOut = async () => {
    try {
      await navigator.clipboard.writeText(output);
      setNotice(`Copied ${tab} output.`);
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="ddl-panel">
      <div className="ddl-head">
        <strong>SQL DDL → ERD &amp; TS</strong>
        <div className="ddl-row">
          <button type="button" className={tab === 'mermaid' ? 'ddl-primary' : ''} onClick={() => setTab('mermaid')}>Mermaid ERD</button>
          <button type="button" className={tab === 'ts' ? 'ddl-primary' : ''} onClick={() => setTab('ts')}>TypeScript</button>
          <button type="button" onClick={copyOut}>Copy</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <textarea rows={8} value={sql} onChange={(e) => setSql(e.target.value)} spellCheck={false} />
      <div className="ddl-meta">
        <span>Tables: <b>{parsed.tables.length}</b></span>
        <span>Foreign Keys: <b>{parsed.relations.length}</b></span>
      </div>
      <pre className="ddl-pre">{output}</pre>
      {notice && <div className="ddl-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="ddl-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="ddl-modal"><DdlErdPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="ddl-tbtn" title="SQL CREATE TABLE to Mermaid ERD & TypeScript DTOs" aria-label="SQL DDL ERD" onClick={onOpen}>
      <ErdIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __DDL_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'sql-ddl-erd: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'SQL → ERD',
      guide: [{ id: 'sql-ddl-erd', order: 73, title: () => 'SQL DDL → ERD & TS', description: () => 'Parse CREATE TABLE DDL into Mermaid erDiagram & TypeScript DTOs', icon: ErdIcon }],
    });
  }, 'sql-ddl-erd: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <DdlErdPanel />,
  )), 'sql-ddl-erd: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'sql-ddl-erd-modal', order: 95, inject: () => ({ store }) },
    ModalHost,
  )), 'sql-ddl-erd: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'sql-ddl-erd-trigger', order: 28, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'sql-ddl-erd: trigger');
}

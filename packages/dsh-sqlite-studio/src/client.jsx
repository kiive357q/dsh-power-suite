import React, { useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

const PLUGIN_ID = 'dsh-sqlite-studio';
const TAB_KIND = 'sqlite-studio';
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

function DbIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <ellipse cx="12" cy="5" rx="9" ry="3" />
      <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
      <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
    </svg>
  );
}

function SqlitePanel({ onClose }) {
  const [dbPath, setDbPath] = useState('');
  const [schema, setSchema] = useState(null);
  const [sql, setSql] = useState('SELECT name, type FROM sqlite_master ORDER BY name LIMIT 25');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadSchema = async () => {
    setError('');
    try {
      const r = await fetch(`/sqlite-studio-api/schema?db=${encodeURIComponent(dbPath.trim())}`).then((x) => x.json());
      if (!r.ok) setError(r.error);
      else setSchema(r);
    } catch (e) {
      setError(e.message);
    }
  };

  const runSql = async (queryOverride) => {
    setError('');
    const targetSql = typeof queryOverride === 'string' ? queryOverride : sql;
    if (typeof queryOverride === 'string') setSql(queryOverride);
    try {
      const r = await fetch('/sqlite-studio-api/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ db: dbPath.trim(), sql: targetSql, limit: 100 }),
      }).then((x) => x.json());
      if (!r.ok) setError(r.error);
      else setResult(r);
    } catch (e) {
      setError(e.message);
    }
  };

  const copyMd = async () => {
    if (!result?.markdown) return;
    try {
      await navigator.clipboard.writeText(result.markdown);
      setNotice('Copied Markdown table to clipboard.');
    } catch {}
  };

  return (
    <div className="sq-panel">
      <div className="sq-head">
        <strong>SQLite Studio (RO)</strong>
        <div className="sq-row">
          {result?.markdown && <button type="button" onClick={copyMd}>Copy MD</button>}
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="sq-row" style={{ marginBottom: 8 }}>
        <input className="sq-grow" placeholder="Path to local .db / .sqlite file" value={dbPath} onChange={(e) => setDbPath(e.target.value)} />
        <button type="button" className="sq-primary" onClick={loadSchema}>Open</button>
      </div>

      {schema?.ok && (
        <div className="sq-tables">
          {schema.tables.map((t) => (
            <button
              type="button"
              key={t.name}
              className="sq-table-chip"
              onClick={() => runSql(`SELECT * FROM "${t.name.replaceAll('"', '""')}" LIMIT 30`)}
              title={t.columns.map((c) => `${c.name} ${c.type}`).join(', ')}
            >
              <b>{t.name}</b> <small>({t.rowCount ?? '?'})</small>
            </button>
          ))}
        </div>
      )}

      <textarea className="sq-sql" rows={3} value={sql} onChange={(e) => setSql(e.target.value)} placeholder="Read-only SELECT / PRAGMA / EXPLAIN..." />
      <div className="sq-row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
        <small className="sq-muted">Native Node 22 node:sqlite · Read-Only Guard</small>
        <button type="button" className="sq-primary" onClick={() => runSql()}>Run SQL</button>
      </div>

      {error && <div className="sq-err">{error}</div>}
      {result?.ok && (
        <div className="sq-results">
          <div className="sq-muted" style={{ marginBottom: 6 }}>
            {result.totalReturned} row(s) in {result.latencyMs} ms{result.truncated ? ' (capped)' : ''}
          </div>
          <div className="sq-table-wrap">
            <table>
              <thead><tr>{result.columns.map((c) => <th key={c}>{c}</th>)}</tr></thead>
              <tbody>
                {result.rows.map((r, i) => (
                  <tr key={i}>{result.columns.map((c) => <td key={c}>{String(r[c] ?? 'NULL')}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {notice && <div className="sq-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="sq-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="sq-modal"><SqlitePanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="sq-tbtn" title="SQLite Studio (Read-Only)" aria-label="SQLite Studio" onClick={onOpen}>
      <DbIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __SQ_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'sqlite-studio: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'SQLite',
      guide: [{ id: 'sqlite-studio', order: 22, title: () => 'SQLite Studio', description: () => 'Zero-dependency read-only SQLite explorer & SQL runner', icon: DbIcon }],
    });
  }, 'sqlite-studio: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <SqlitePanel />,
  )), 'sqlite-studio: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'sqlite-studio-modal', order: 44, inject: () => ({ store }) },
    ModalHost,
  )), 'sqlite-studio: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'sqlite-studio-trigger', order: 79, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'sqlite-studio: trigger');
}

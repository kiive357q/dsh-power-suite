import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { formatSql, lintSql, minifySql } from './sql-core.mjs';

const PLUGIN_ID = 'dsh-sql-formatter-lab';
const TAB_KIND = 'sql-formatter-lab';
export const inject = ['slots'];

const SAMPLE_SQL = `select u.id, u.email, count(o.id) as orders from users u left join orders o on o.user_id = u.id where u.active = true and o.total > 50 group by u.id, u.email order by orders desc limit 20;`;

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

function SqlIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <ellipse cx="12" cy="5" rx="9" ry="3" />
      <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
      <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
    </svg>
  );
}

function SqlFmtPanel({ onClose }) {
  const [sql, setSql] = useState(SAMPLE_SQL);
  const [mode, setMode] = useState('format');
  const [uppercase, setUppercase] = useState(true);
  const [notice, setNotice] = useState('');

  const out = useMemo(() => (mode === 'format' ? formatSql(sql, { uppercase }) : minifySql(sql)), [sql, mode, uppercase]);
  const lint = useMemo(() => lintSql(sql), [sql]);

  const copyOut = async () => {
    try {
      await navigator.clipboard.writeText(out);
      setNotice('Copied SQL output.');
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="sqlf-panel">
      <div className="sqlf-head">
        <strong>SQL Formatter & Linter</strong>
        <div className="sqlf-row">
          <button type="button" className="sqlf-primary" onClick={copyOut}>Copy</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="sqlf-row" style={{ marginBottom: 6 }}>
        <button type="button" aria-pressed={mode === 'format'} onClick={() => setMode('format')}>Pretty</button>
        <button type="button" aria-pressed={mode === 'minify'} onClick={() => setMode('minify')}>Minify</button>
        <label style={{ fontSize: 11, color: '#9eb0cf' }}>
          <input type="checkbox" checked={uppercase} onChange={(e) => setUppercase(e.target.checked)} /> UPPER keywords
        </label>
      </div>

      <textarea rows={5} value={sql} onChange={(e) => setSql(e.target.value)} spellCheck={false} />

      <div className={`sqlf-lint ${lint.highRiskCount ? 'bad' : 'ok'}`}>
        <strong>{lint.highRiskCount ? `HIGH RISK (${lint.highRiskCount})` : lint.findings.length ? `${lint.findings.length} Advisory` : 'SAFE'}</strong>
        <small> · {lint.statementCount} stmt(s) · readOnly={String(lint.safeForReadOnly)}</small>
        {lint.findings.map((f, i) => <div key={i}>[{f.severity}] {f.message}</div>)}
      </div>

      <pre className="sqlf-out">{out}</pre>
      {notice && <div className="sqlf-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="sqlf-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="sqlf-modal"><SqlFmtPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="sqlf-tbtn" title="SQL Formatter & Safety Linter" aria-label="SQL Formatter" onClick={onOpen}>
      <SqlIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __SQLF_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'sql-formatter-lab: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'SQL Lint',
      guide: [{ id: 'sql-formatter-lab', order: 40, title: () => 'SQL Formatter & Linter', description: () => 'Offline SQL pretty-formatter, minifier & destructive query linter', icon: SqlIcon }],
    });
  }, 'sql-formatter-lab: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <SqlFmtPanel />,
  )), 'sql-formatter-lab: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'sql-formatter-lab-modal', order: 62, inject: () => ({ store }) },
    ModalHost,
  )), 'sql-formatter-lab: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'sql-formatter-lab-trigger', order: 61, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'sql-formatter-lab: trigger');
}

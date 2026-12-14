import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { csvToJsonObjects, csvToMarkdown, parseCsv, profileColumns } from './csv-core.mjs';

const PLUGIN_ID = 'dsh-csv-table-lab';
const TAB_KIND = 'csv-table-lab';
export const inject = ['slots'];

const SAMPLE_CSV = `model,tier,latency_ms,cost_per_1m
local-npu,L0,18.4,0
local-smart,L1,62.1,0
deepseek-chat,Cloud,410.5,0.27
claude-sonnet,Cloud,690.0,3.00`;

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

function TableIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <line x1="3" y1="9" x2="21" y2="9" />
      <line x1="3" y1="15" x2="21" y2="15" />
      <line x1="9" y1="3" x2="9" y2="21" />
    </svg>
  );
}

function CsvPanel({ onClose }) {
  const [file, setFile] = useState('');
  const [raw, setRaw] = useState(SAMPLE_CSV);
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState('table');
  const [notice, setNotice] = useState('');

  const parsed = useMemo(() => parseCsv(raw), [raw]);
  const profile = useMemo(() => profileColumns(parsed), [parsed]);
  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return parsed.rows;
    return parsed.rows.filter((r) => r.some((cell) => String(cell).toLowerCase().includes(q)));
  }, [parsed, query]);

  const loadFile = async () => {
    if (!file.trim()) return;
    const r = await fetch(`/csv-lab-api/read?file=${encodeURIComponent(file.trim())}`).then((x) => x.json());
    if (r.ok) {
      setRaw(r.raw);
      setNotice(`Loaded ${r.rowCount} rows.`);
    } else {
      setNotice(r.error || 'Failed to read CSV');
    }
  };

  const copyAs = async (kind) => {
    const txt = kind === 'md'
      ? csvToMarkdown({ headers: parsed.headers, rows: filteredRows }, 100)
      : JSON.stringify(csvToJsonObjects({ headers: parsed.headers, rows: filteredRows }), null, 2);
    try {
      await navigator.clipboard.writeText(txt);
      setNotice(`Copied ${kind.toUpperCase()} (${filteredRows.length} rows).`);
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="csv-panel">
      <div className="csv-head">
        <strong>CSV Table Lab</strong>
        <div className="csv-row">
          <button type="button" onClick={() => copyAs('md')}>Copy MD</button>
          <button type="button" onClick={() => copyAs('json')}>Copy JSON</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="csv-row" style={{ marginBottom: 6 }}>
        <input className="csv-input" value={file} onChange={(e) => setFile(e.target.value)} placeholder="Optional local .csv / .tsv path..." />
        <button type="button" className="csv-primary" onClick={loadFile}>Load</button>
      </div>

      <div className="csv-tabs">
        <button type="button" aria-pressed={tab === 'table'} onClick={() => setTab('table')}>Table ({filteredRows.length})</button>
        <button type="button" aria-pressed={tab === 'stats'} onClick={() => setTab('stats')}>Stats ({profile.length})</button>
        <button type="button" aria-pressed={tab === 'raw'} onClick={() => setTab('raw')}>Source</button>
      </div>

      {tab === 'table' && (
        <>
          <input className="csv-input" style={{ width: '100%', marginBottom: 6 }} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter rows..." />
          <div className="csv-wrap">
            <table>
              <thead><tr>{parsed.headers.map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
              <tbody>
                {filteredRows.slice(0, 100).map((r, ri) => (
                  <tr key={ri}>{r.map((cell, ci) => <td key={ci}>{cell}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'stats' && (
        <div className="csv-stats">
          {profile.map((c) => (
            <div key={c.name} className="csv-card">
              <strong>{c.name}</strong> <small>({c.type})</small>
              <div>
                {c.type === 'number'
                  ? `min ${c.min} · max ${c.max} · mean ${c.mean} · sum ${c.sum}`
                  : `count ${c.count} · unique ${c.unique} · nulls ${c.nulls}`}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'raw' && <textarea rows={8} value={raw} onChange={(e) => setRaw(e.target.value)} />}
      {notice && <div className="csv-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="csv-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="csv-modal"><CsvPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="csv-tbtn" title="CSV Table & Stats Lab" aria-label="CSV Table Lab" onClick={onOpen}>
      <TableIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __CSV_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'csv-table-lab: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'CSV Lab',
      guide: [{ id: 'csv-table-lab', order: 33, title: () => 'CSV Table Lab', description: () => 'Offline CSV/TSV viewer, column stats & Markdown/JSON converter', icon: TableIcon }],
    });
  }, 'csv-table-lab: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <CsvPanel />,
  )), 'csv-table-lab: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'csv-table-lab-modal', order: 55, inject: () => ({ store }) },
    ModalHost,
  )), 'csv-table-lab: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'csv-table-lab-trigger', order: 68, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'csv-table-lab: trigger');
}

import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { estimateDatasetStorage, formatBytes } from './storage-core.mjs';

const PLUGIN_ID = 'dsh-parquet-arrow-sizer';
const TAB_KIND = 'parquet-arrow-sizer';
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

function ColumnarDbIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <ellipse cx="12" cy="5" rx="8" ry="3" />
      <path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5" />
      <path d="M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3" />
    </svg>
  );
}

function StorageSizerPanel({ onClose }) {
  const [rows, setRows] = useState('50M');
  const [codec, setCodec] = useState('zstd');
  const [schema, setSchema] = useState('id:int64, ts:timestamp, tenant:string(24), score:float64, vec:embedding(768)');

  const result = useMemo(() => {
    try {
      return { ok: true, data: estimateDatasetStorage({ rows, schema, codec }) };
    } catch (e) {
      return { ok: false, error: String(e?.message ?? e) };
    }
  }, [rows, schema, codec]);

  return (
    <div className="pas-panel">
      <div className="pas-head">
        <strong>Parquet, Arrow &amp; Warehouse Sizer</strong>
        {onClose && <button type="button" onClick={onClose}>×</button>}
      </div>

      <div className="pas-row">
        <input type="text" value={rows} onChange={(e) => setRows(e.target.value)} placeholder="Rows (e.g. 50M)" />
        <select value={codec} onChange={(e) => setCodec(e.target.value)}>
          <option value="zstd">Parquet Zstd</option>
          <option value="snappy">Parquet Snappy</option>
          <option value="gzip">Parquet Gzip</option>
          <option value="uncompressed">Uncompressed</option>
        </select>
      </div>

      <textarea value={schema} onChange={(e) => setSchema(e.target.value)} spellCheck={false} />

      {!result.ok ? (
        <div className="pas-err">{result.error}</div>
      ) : (
        <>
          <div className="pas-grid">
            <div className="pas-card"><span>Apache Arrow RAM</span><b>{result.data.totals.arrowFormatted}</b></div>
            <div className="pas-card"><span>Parquet ({result.data.codec.toUpperCase()})</span><b>{result.data.totals.parquetFormatted}</b></div>
            <div className="pas-card"><span>CSV / JSONL Disk</span><b>{result.data.totals.csvFormatted} / {result.data.totals.jsonlFormatted}</b></div>
            <div className="pas-card"><span>$5/TB Cost / 1k Queries</span><b>${result.data.warehouseScan.prunedParquetPer1kQueriesUsd} (-{result.data.warehouseScan.scanReductionPct}%)</b></div>
          </div>
          <div>
            {result.data.columns.map((c) => (
              <div key={c.name} className="pas-row" style={{ justifyContent: 'space-between', padding: '3px 0' }}>
                <code>{c.name}: {c.type}</code>
                <span>Arrow {formatBytes(c.arrowBytes)} → Parquet {formatBytes(c.parquetBytes)}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="pas-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="pas-modal"><StorageSizerPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="pas-tbtn" title="Parquet, Arrow & Warehouse Sizer" aria-label="Parquet Arrow Sizer" onClick={onOpen}>
      <ColumnarDbIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __STORAGE_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'parquet-arrow-sizer: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Parquet / Arrow',
      guide: [{ id: 'parquet-arrow-sizer', order: 92, title: () => 'Parquet & Arrow Sizer', description: () => 'Columnar storage, Arrow RAM & $5/TB warehouse scan cost estimator', icon: ColumnarDbIcon }],
    });
  }, 'parquet-arrow-sizer: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <StorageSizerPanel />,
  )), 'parquet-arrow-sizer: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'parquet-arrow-sizer-modal', order: 114, inject: () => ({ store }) },
    ModalHost,
  )), 'parquet-arrow-sizer: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'parquet-arrow-sizer-trigger', order: 9, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'parquet-arrow-sizer: trigger');
}

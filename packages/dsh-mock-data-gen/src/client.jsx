import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { formatMockOutput, PRESET_NAMES } from './mock-core.mjs';

const PLUGIN_ID = 'dsh-mock-data-gen';
const TAB_KIND = 'mock-data-gen';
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

function DiceIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" />
      <circle cx="15.5" cy="8.5" r="1.2" fill="currentColor" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" />
      <circle cx="8.5" cy="15.5" r="1.2" fill="currentColor" />
      <circle cx="15.5" cy="15.5" r="1.2" fill="currentColor" />
    </svg>
  );
}

function MockDataPanel({ onClose }) {
  const [preset, setPreset] = useState('users');
  const [count, setCount] = useState(5);
  const [seed, setSeed] = useState(42);
  const [format, setFormat] = useState('json');
  const [notice, setNotice] = useState('');

  const result = useMemo(
    () => formatMockOutput({ preset, count, seed, format }),
    [preset, count, seed, format],
  );

  const copyOut = async () => {
    try {
      await navigator.clipboard.writeText(result.output);
      setNotice(`Copied ${result.count} ${result.preset} row(s) as ${format.toUpperCase()}.`);
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="mock-panel">
      <div className="mock-head">
        <strong>Mock Data Generator</strong>
        <div className="mock-row">
          <button type="button" className="mock-primary" onClick={copyOut}>Copy {format.toUpperCase()}</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="mock-controls">
        <label>
          Schema
          <select value={preset} onChange={(e) => setPreset(e.target.value)}>
            {PRESET_NAMES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
        <label>
          Rows
          <input type="number" min={1} max={200} value={count} onChange={(e) => setCount(Number(e.target.value) || 1)} />
        </label>
        <label>
          Seed
          <input type="number" value={seed} onChange={(e) => setSeed(Number(e.target.value) || 1)} />
        </label>
        <button type="button" onClick={() => setSeed(Math.floor(Math.random() * 99999) + 1)}>Roll Seed</button>
      </div>

      <div className="mock-row">
        {['json', 'csv', 'sql'].map((f) => (
          <button key={f} type="button" className={format === f ? 'mock-primary' : ''} onClick={() => setFormat(f)}>
            {f.toUpperCase()}
          </button>
        ))}
        <span className="mock-meta">Deterministic Mulberry32 · {result.count} rows</span>
      </div>

      <pre className="mock-pre">{result.output}</pre>
      {notice && <div className="mock-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="mock-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="mock-modal"><MockDataPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="mock-tbtn" title="Deterministic Mock Data Generator (JSON/CSV/SQL)" aria-label="Mock Data" onClick={onOpen}>
      <DiceIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __MOCK_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'mock-data-gen: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Mock Data',
      guide: [{ id: 'mock-data-gen', order: 48, title: () => 'Mock Data Generator', description: () => 'Seeded deterministic JSON, CSV & SQL INSERT dataset builder', icon: DiceIcon }],
    });
  }, 'mock-data-gen: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <MockDataPanel />,
  )), 'mock-data-gen: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'mock-data-gen-modal', order: 70, inject: () => ({ store }) },
    ModalHost,
  )), 'mock-data-gen: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'mock-data-gen-trigger', order: 53, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'mock-data-gen: trigger');
}

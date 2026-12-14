import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { computeFluidClamp, generateLayoutCode } from './csslab-core.mjs';

const PLUGIN_ID = 'dsh-css-layout-clamp';
const TAB_KIND = 'css-layout-clamp';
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

function LayoutGridIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="18" height="7" rx="1" />
    </svg>
  );
}

function CssLayoutPanel({ onClose }) {
  const [tab, setTab] = useState('clamp');
  const [minPx, setMinPx] = useState(16);
  const [maxPx, setMaxPx] = useState(36);
  const [minVw, setMinVw] = useState(375);
  const [maxVw, setMaxVw] = useState(1440);
  const [mode, setMode] = useState('grid');
  const [minColPx, setMinColPx] = useState(200);
  const [gapPx, setGapPx] = useState(16);
  const [notice, setNotice] = useState('');

  const clampRes = useMemo(() => {
    try { return { ok: true, data: computeFluidClamp({ minPx, maxPx, minVw, maxVw }) }; }
    catch (e) { return { ok: false, error: e.message }; }
  }, [minPx, maxPx, minVw, maxVw]);

  const layout = useMemo(() => generateLayoutCode({ mode, minColPx, gapPx }), [mode, minColPx, gapPx]);

  const copy = async (txt, msg) => {
    try {
      await navigator.clipboard.writeText(txt);
      setNotice(msg);
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="csl-panel">
      <div className="csl-head">
        <strong>CSS Layout &amp; Fluid Clamp</strong>
        <div className="csl-row">
          <button type="button" className={tab === 'clamp' ? 'csl-primary' : ''} onClick={() => setTab('clamp')}>clamp()</button>
          <button type="button" className={tab === 'layout' ? 'csl-primary' : ''} onClick={() => setTab('layout')}>Grid / Flex</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      {tab === 'clamp' ? (
        <>
          <div className="csl-grid4">
            <label>Min px<input type="number" value={minPx} onChange={(e) => setMinPx(Number(e.target.value))} /></label>
            <label>Max px<input type="number" value={maxPx} onChange={(e) => setMaxPx(Number(e.target.value))} /></label>
            <label>Min VW<input type="number" value={minVw} onChange={(e) => setMinVw(Number(e.target.value))} /></label>
            <label>Max VW<input type="number" value={maxVw} onChange={(e) => setMaxVw(Number(e.target.value))} /></label>
          </div>
          {!clampRes.ok ? (
            <div className="csl-err">{clampRes.error}</div>
          ) : (
            <>
              <pre className="csl-pre">{`font-size: ${clampRes.data.expression};`}</pre>
              <button type="button" className="csl-primary" onClick={() => copy(clampRes.data.expression, 'Copied clamp() expression.')}>Copy clamp()</button>
            </>
          )}
        </>
      ) : (
        <>
          <div className="csl-row">
            <select value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="grid">Responsive Auto-Fit Grid</option>
              <option value="flex">Flexbox Wrap</option>
            </select>
            {mode === 'grid' && (
              <label className="csl-inline">Min Col px <input type="number" value={minColPx} onChange={(e) => setMinColPx(Number(e.target.value))} /></label>
            )}
            <label className="csl-inline">Gap px <input type="number" value={gapPx} onChange={(e) => setGapPx(Number(e.target.value))} /></label>
          </div>
          <pre className="csl-pre">{layout.css}</pre>
          <pre className="csl-pre">{`Tailwind: ${layout.tailwind}`}</pre>
          <div className="csl-row">
            <button type="button" className="csl-primary" onClick={() => copy(layout.css, 'Copied CSS.')}>Copy CSS</button>
            <button type="button" onClick={() => copy(layout.tailwind, 'Copied Tailwind classes.')}>Copy Tailwind</button>
          </div>
        </>
      )}
      {notice && <div className="csl-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="csl-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="csl-modal"><CssLayoutPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="csl-tbtn" title="CSS Grid/Flexbox & Fluid clamp() Generator" aria-label="CSS Layout" onClick={onOpen}>
      <LayoutGridIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __CSSLAB_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'css-layout-clamp: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'CSS Layout',
      guide: [{ id: 'css-layout-clamp', order: 77, title: () => 'CSS Layout & Clamp', description: () => 'Auto-fit Grid/Flexbox + Tailwind & fluid clamp() typography calculator', icon: LayoutGridIcon }],
    });
  }, 'css-layout-clamp: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <CssLayoutPanel />,
  )), 'css-layout-clamp: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'css-layout-clamp-modal', order: 99, inject: () => ({ store }) },
    ModalHost,
  )), 'css-layout-clamp: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'css-layout-clamp-trigger', order: 24, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'css-layout-clamp: trigger');
}

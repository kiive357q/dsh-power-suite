import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { analyzeMatrix, computeStats, evalMathExpr } from './math-core.mjs';

const PLUGIN_ID = 'dsh-math-matrix-stats';
const TAB_KIND = 'math-matrix-stats';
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

function SigmaIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="18 5 6 5 13 12 6 19 18 19" />
    </svg>
  );
}

function MathStatsPanel({ onClose }) {
  const [tab, setTab] = useState('calc');
  const [expr, setExpr] = useState('log2(4096) * sqrt(144) + sin(pi / 2)');
  const [samples, setSamples] = useState('12.4, 15.1, 14.8, 19.2, 22.0, 28.5, 41.3, 98.7');
  const [matText, setMatText] = useState('2 1 0\n1 3 1\n0 1 2');

  const calcRes = useMemo(() => {
    try { return { ok: true, value: evalMathExpr(expr) }; }
    catch (e) { return { ok: false, error: e.message }; }
  }, [expr]);

  const statsRes = useMemo(() => {
    try { return { ok: true, data: computeStats(samples) }; }
    catch (e) { return { ok: false, error: e.message }; }
  }, [samples]);

  const matRes = useMemo(() => {
    try { return { ok: true, data: analyzeMatrix(matText) }; }
    catch (e) { return { ok: false, error: e.message }; }
  }, [matText]);

  return (
    <div className="mth-panel">
      <div className="mth-head">
        <strong>Math, Stats &amp; Matrix</strong>
        <div className="mth-row">
          {['calc', 'stats', 'matrix'].map((t) => (
            <button key={t} type="button" className={tab === t ? 'mth-primary' : ''} onClick={() => setTab(t)}>
              {t.toUpperCase()}
            </button>
          ))}
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      {tab === 'calc' && (
        <>
          <input type="text" value={expr} onChange={(e) => setExpr(e.target.value)} placeholder="e.g. (2^16 - 1) / 3" spellCheck={false} />
          {calcRes.ok ? (
            <div className="mth-result">= {calcRes.value}</div>
          ) : (
            <div className="mth-err">{calcRes.error}</div>
          )}
          <div className="mth-hint">Functions: sin, cos, tan, sqrt, cbrt, abs, ln, log10, log2, exp, pow, min, max · Constants: pi, e, tau, phi</div>
        </>
      )}

      {tab === 'stats' && (
        <>
          <textarea rows={4} value={samples} onChange={(e) => setSamples(e.target.value)} spellCheck={false} />
          {statsRes.ok ? (
            <div className="mth-grid">
              {Object.entries(statsRes.data).map(([k, v]) => (
                <div key={k} className="mth-card"><span>{k}</span><b>{v}</b></div>
              ))}
            </div>
          ) : (
            <div className="mth-err">{statsRes.error}</div>
          )}
        </>
      )}

      {tab === 'matrix' && (
        <>
          <textarea rows={4} value={matText} onChange={(e) => setMatText(e.target.value)} spellCheck={false} />
          {matRes.ok ? (
            <>
              <div className="mth-meta">
                <span>Shape: <b>{matRes.data.shape}</b></span>
                {matRes.data.isSquare && <span>Trace: <b>{matRes.data.trace}</b></span>}
                {matRes.data.isSquare && <span>Det: <b>{matRes.data.determinant}</b></span>}
              </div>
              <pre className="mth-pre">
                Transpose:{'\n'}{matRes.data.transpose.map((r) => r.join('\t')).join('\n')}
              </pre>
            </>
          ) : (
            <div className="mth-err">{matRes.error}</div>
          )}
        </>
      )}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="mth-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="mth-modal"><MathStatsPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="mth-tbtn" title="Safe Scientific Calculator, Descriptive Stats & Matrix Workbench" aria-label="Math Stats" onClick={onOpen}>
      <SigmaIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __MATH_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'math-matrix-stats: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Math & Stats',
      guide: [{ id: 'math-matrix-stats', order: 59, title: () => 'Math, Stats & Matrix', description: () => 'Zero-eval scientific calculator, descriptive stats (IQR/P95/P99) & matrix analyzer', icon: SigmaIcon }],
    });
  }, 'math-matrix-stats: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <MathStatsPanel />,
  )), 'math-matrix-stats: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'math-matrix-stats-modal', order: 81, inject: () => ({ store }) },
    ModalHost,
  )), 'math-matrix-stats: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'math-matrix-stats-trigger', order: 42, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'math-matrix-stats: trigger');
}

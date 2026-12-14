import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { computeSlaBudget, simulateBackoff } from './sre-core.mjs';

const PLUGIN_ID = 'dsh-api-rate-backoff-sim';
const TAB_KIND = 'api-rate-backoff-sim';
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

function GaugeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 14l4-4" />
      <path d="M3.34 19a10 10 0 1 1 17.32 0" />
    </svg>
  );
}

function SreCalcPanel({ onClose }) {
  const [baseMs, setBaseMs] = useState(250);
  const [maxMs, setMaxMs] = useState(10000);
  const [attempts, setAttempts] = useState(6);
  const [slaPct, setSlaPct] = useState('99.95');

  const backoff = useMemo(() => simulateBackoff({ baseMs, maxMs, attempts }), [baseMs, maxMs, attempts]);
  const sla = useMemo(() => {
    try { return { ok: true, data: computeSlaBudget(slaPct) }; }
    catch (e) { return { ok: false, error: e.message }; }
  }, [slaPct]);

  return (
    <div className="sre-panel">
      <div className="sre-head">
        <strong>Backoff &amp; SLA Calculator</strong>
        {onClose && <button type="button" onClick={onClose}>×</button>}
      </div>

      <div className="sre-row">
        <label>Base ms<input type="number" value={baseMs} onChange={(e) => setBaseMs(Number(e.target.value))} /></label>
        <label>Cap ms<input type="number" value={maxMs} onChange={(e) => setMaxMs(Number(e.target.value))} /></label>
        <label>Retries<input type="number" value={attempts} onChange={(e) => setAttempts(Number(e.target.value))} /></label>
        <label>SLA %<input type="text" value={slaPct} onChange={(e) => setSlaPct(e.target.value)} /></label>
      </div>

      <div className="sre-meta">
        Worst-case wait: <b>{backoff.maxCumulativeMs}ms</b> · Expected Full-Jitter: <b>~{backoff.expectedFullJitterMs}ms</b>
      </div>
      <div className="sre-list">
        {backoff.steps.map((s) => (
          <div key={s.attempt} className="sre-item">
            <code>Attempt #{s.attempt}</code>
            <span>Full: {s.fullJitterRange}</span>
            <span>Equal: {s.equalJitterRange}</span>
          </div>
        ))}
      </div>

      {sla.ok ? (
        <div className="sre-sla">
          <b>SLA {sla.data.uptimePct}% Downtime Budget:</b> Day {sla.data.daily} · Month {sla.data.monthly} · Year {sla.data.yearly} ({sla.data.failedPerMillionReq}/1M req)
        </div>
      ) : (
        <div className="sre-err">{sla.error}</div>
      )}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="sre-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="sre-modal"><SreCalcPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="sre-tbtn" title="SRE Backoff Jitter Simulator & SLA Error-Budget Calculator" aria-label="SRE Backoff SLA" onClick={onOpen}>
      <GaugeIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __SRE_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'api-rate-backoff-sim: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Backoff / SLA',
      guide: [{ id: 'api-rate-backoff-sim', order: 90, title: () => 'Backoff & SLA Simulator', description: () => 'Exponential backoff + full/equal jitter & SLA downtime error budgets', icon: GaugeIcon }],
    });
  }, 'api-rate-backoff-sim: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <SreCalcPanel />,
  )), 'api-rate-backoff-sim: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'api-rate-backoff-sim-modal', order: 112, inject: () => ({ store }) },
    ModalHost,
  )), 'api-rate-backoff-sim: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'api-rate-backoff-sim-trigger', order: 11, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'api-rate-backoff-sim: trigger');
}

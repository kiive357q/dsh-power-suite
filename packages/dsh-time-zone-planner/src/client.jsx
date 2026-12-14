import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { ALL_ZONES, computeOverlapSlots, formatAcrossZones, parseFlexibleTime } from './tz-core.mjs';

const PLUGIN_ID = 'dsh-time-zone-planner';
const TAB_KIND = 'time-zone-planner';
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

function ClockIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <polyline points="12 7 12 12 15.5 14" />
    </svg>
  );
}

function TimeZonePanel({ onClose }) {
  const [timeInput, setTimeInput] = useState('now');
  const [selected, setSelected] = useState(['Asia/Shanghai', 'Europe/London', 'America/New_York']);
  const [tab, setTab] = useState('clock');

  const converted = useMemo(() => {
    try {
      return { ok: true, data: formatAcrossZones(parseFlexibleTime(timeInput), selected) };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }, [timeInput, selected]);

  const overlap = useMemo(() => computeOverlapSlots(selected), [selected]);

  const toggleZone = (z) => {
    setSelected((prev) => (prev.includes(z) ? (prev.length > 1 ? prev.filter((x) => x !== z) : prev) : [...prev, z]));
  };

  return (
    <div className="tz-panel">
      <div className="tz-head">
        <strong>Time Zone Planner</strong>
        <div className="tz-row">
          <button type="button" className={tab === 'clock' ? 'tz-primary' : ''} onClick={() => setTab('clock')}>Convert</button>
          <button type="button" className={tab === 'overlap' ? 'tz-primary' : ''} onClick={() => setTab('overlap')}>Overlap</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="tz-chips">
        {ALL_ZONES.map((z) => (
          <button key={z} type="button" className={selected.includes(z) ? 'tz-primary' : ''} onClick={() => toggleZone(z)}>
            {z.replace(/^[^/]+\//, '')}
          </button>
        ))}
      </div>

      {tab === 'clock' ? (
        <>
          <div className="tz-row">
            <input type="text" value={timeInput} onChange={(e) => setTimeInput(e.target.value)} placeholder="now, ISO-8601, or Unix epoch" />
            <button type="button" onClick={() => setTimeInput(new Date().toISOString())}>Now ISO</button>
          </div>
          {!converted.ok ? (
            <div className="tz-err">{converted.error}</div>
          ) : (
            <>
              <div className="tz-meta">
                <span>Epoch: <code>{converted.data.epochSec}</code></span>
                <span>ISO: <code>{converted.data.iso}</code></span>
              </div>
              <div className="tz-list">
                {converted.data.rows.map((r) => (
                  <div key={r.zone} className={`tz-item st-${r.status}`}>
                    <strong>{r.zone}</strong>
                    <code>{r.weekday} {r.localTime}</code>
                    <span className="tz-tag">{r.status}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      ) : (
        <div className="tz-overlap">
          <div className="tz-meta">
            <span>Business (09–18): <b>{overlap.workOverlapHours.length}h</b></span>
            <span>Awake (07–22): <b>{overlap.awakeOverlapHours.length}h</b></span>
          </div>
          <div className="tz-grid">
            {overlap.slots.map((s) => (
              <div key={s.utcHour} className={`tz-slot ${s.allWork ? 'is-work' : s.allAwake ? 'is-awake' : 'is-night'}`}>
                <code>{s.label}</code>
                <span>{s.perZone.map((p) => `${p.zone.split('/').pop()}:${String(p.hour).padStart(2, '0')}h`).join(' · ')}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="tz-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="tz-modal"><TimeZonePanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="tz-tbtn" title="Multi-Timezone Converter & Meeting Overlap Planner" aria-label="Time Zone Planner" onClick={onOpen}>
      <ClockIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __TZ_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'time-zone-planner: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Time Zones',
      guide: [{ id: 'time-zone-planner', order: 55, title: () => 'Time Zone Planner', description: () => 'IANA world clock, Unix epoch/ISO converter & 24h meeting overlap finder', icon: ClockIcon }],
    });
  }, 'time-zone-planner: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <TimeZonePanel />,
  )), 'time-zone-planner: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'time-zone-planner-modal', order: 77, inject: () => ({ store }) },
    ModalHost,
  )), 'time-zone-planner: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'time-zone-planner-trigger', order: 46, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'time-zone-planner: trigger');
}

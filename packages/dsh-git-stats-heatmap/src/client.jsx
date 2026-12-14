import React, { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

const PLUGIN_ID = 'dsh-git-stats-heatmap';
const TAB_KIND = 'git-stats-heatmap';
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

function GridIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
    </svg>
  );
}

function cellColor(count, max) {
  if (!count) return '#162033';
  const ratio = count / Math.max(1, max);
  if (ratio > 0.75) return '#34d399';
  if (ratio > 0.45) return '#10b981';
  if (ratio > 0.2) return '#059669';
  return '#065f46';
}

function HeatmapPanel({ onClose }) {
  const [cwd, setCwd] = useState('');
  const [data, setData] = useState(null);

  const load = useCallback(async () => {
    try {
      const qs = new URLSearchParams({ days: '84' });
      if (cwd.trim()) qs.set('cwd', cwd.trim());
      const r = await fetch(`/git-stats-api/stats?${qs}`).then((x) => x.json());
      setData(r);
    } catch {}
  }, [cwd]);

  useEffect(() => { load(); }, [load]);

  const cells = data?.cells || [];
  const cols = Math.ceil(cells.length / 7);

  return (
    <div className="gsh-panel">
      <div className="gsh-head">
        <strong>Git Activity Heatmap</strong>
        <div className="gsh-row">
          <button type="button" onClick={load}>Refresh</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="gsh-row" style={{ marginBottom: 8 }}>
        <input className="gsh-input" value={cwd} onChange={(e) => setCwd(e.target.value)} placeholder="Git repo path (blank = current cwd)" />
      </div>

      {!data?.ok ? (
        <p className="gsh-muted">{data?.error || 'Not inside a Git repository.'}</p>
      ) : (
        <>
          <div className="gsh-meta">
            Last 12 weeks: <b>{data.totalCommits}</b> commits · <b>{data.activeDays}</b> active days · peak <b>{data.maxDayCount}</b>/day
          </div>
          <div className="gsh-svg-wrap">
            <svg viewBox={`0 0 ${cols * 14 + 4} ${7 * 14 + 4}`} width="100%" aria-label="12-week commit heatmap">
              {cells.map((c, idx) => {
                const col = Math.floor(idx / 7);
                const row = idx % 7;
                return (
                  <rect
                    key={c.day}
                    x={col * 14 + 2}
                    y={row * 14 + 2}
                    width="11"
                    height="11"
                    rx="2"
                    fill={cellColor(c.count, data.maxDayCount)}
                  >
                    <title>{`${c.day}: ${c.count} commit(s)`}</title>
                  </rect>
                );
              })}
            </svg>
          </div>
          <div className="gsh-card">
            <small>TOP CONTRIBUTORS</small>
            {(data.topAuthors || []).map((a) => (
              <div key={a.author} className="gsh-row" style={{ justifyContent: 'space-between', marginTop: 4 }}>
                <span>{a.author}</span>
                <b>{a.count}</b>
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
    <div className="gsh-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="gsh-modal"><HeatmapPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="gsh-tbtn" title="Git Activity Heatmap" aria-label="Git Heatmap" onClick={onOpen}>
      <GridIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __GSH_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'git-stats-heatmap: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Git Stats',
      guide: [{ id: 'git-stats-heatmap', order: 45, title: () => 'Git Activity Heatmap', description: () => '12-week SVG commit heatmap & contributor analytics', icon: GridIcon }],
    });
  }, 'git-stats-heatmap: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <HeatmapPanel />,
  )), 'git-stats-heatmap: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'git-stats-heatmap-modal', order: 67, inject: () => ({ store }) },
    ModalHost,
  )), 'git-stats-heatmap: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'git-stats-heatmap-trigger', order: 56, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'git-stats-heatmap: trigger');
}

import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { calculateCidr, parseChmod } from './netperm-core.mjs';

const PLUGIN_ID = 'dsh-chmod-cidr-lab';
const TAB_KIND = 'chmod-cidr-lab';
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

function NetIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="2" width="6" height="6" rx="1" />
      <rect x="16" y="16" width="6" height="6" rx="1" />
      <rect x="2" y="16" width="6" height="6" rx="1" />
      <path d="M5 8v8M8 19h8M8 5h4a2 2 0 0 1 2 2v9" />
    </svg>
  );
}

function NetPermPanel({ onClose }) {
  const [tab, setTab] = useState('cidr');
  const [cidr, setCidr] = useState('192.168.10.0/24');
  const [testIp, setTestIp] = useState('192.168.10.42');
  const [mode, setMode] = useState(0o755);

  const cidrRes = useMemo(() => {
    try { return { ok: true, ...calculateCidr(cidr, testIp) }; } catch (e) { return { ok: false, error: e.message }; }
  }, [cidr, testIp]);

  const chmodRes = useMemo(() => parseChmod(mode.toString(8).padStart(3, '0')), [mode]);
  const toggleBit = (bit) => setMode((m) => m ^ bit);

  return (
    <div className="np-panel">
      <div className="np-head">
        <strong>CIDR & Chmod Lab</strong>
        {onClose && <button type="button" onClick={onClose}>×</button>}
      </div>

      <div className="np-tabs">
        <button type="button" aria-pressed={tab === 'cidr'} onClick={() => setTab('cidr')}>IPv4 CIDR</button>
        <button type="button" aria-pressed={tab === 'chmod'} onClick={() => setTab('chmod')}>Unix Chmod</button>
      </div>

      {tab === 'cidr' && (
        <div className="np-card">
          <div className="np-row" style={{ marginBottom: 8 }}>
            <input className="np-input" value={cidr} onChange={(e) => setCidr(e.target.value)} placeholder="192.168.1.0/24" />
            <input className="np-input" value={testIp} onChange={(e) => setTestIp(e.target.value)} placeholder="Check IP (optional)" />
          </div>
          {cidrRes.ok ? (
            <div className="np-kv">
              <div>Network: <code>{cidrRes.cidr}</code> · Mask: <code>{cidrRes.netmask}</code></div>
              <div>Usable: <code>{cidrRes.firstUsable} – {cidrRes.lastUsable}</code></div>
              <div>Broadcast: <code>{cidrRes.broadcast}</code> · Hosts: <b>{cidrRes.usableHosts.toLocaleString()}</b></div>
              {cidrRes.containsTestIp !== null && (
                <div className={cidrRes.containsTestIp ? 'np-ok' : 'np-bad'}>
                  {testIp} {cidrRes.containsTestIp ? 'is INSIDE' : 'is OUTSIDE'} {cidrRes.cidr}
                </div>
              )}
            </div>
          ) : <div className="np-bad">{cidrRes.error}</div>}
        </div>
      )}

      {tab === 'chmod' && (
        <div className="np-card">
          <div className="np-big">{chmodRes.octal} <code>{chmodRes.symbolic}</code></div>
          <table className="np-tbl">
            <thead><tr><th>Role</th><th>Read (4)</th><th>Write (2)</th><th>Exec (1)</th></tr></thead>
            <tbody>
              {[
                ['Owner', 256, 128, 64],
                ['Group', 32, 16, 8],
                ['Other', 4, 2, 1],
              ].map(([role, rb, wb, xb]) => (
                <tr key={role}>
                  <td>{role}</td>
                  <td><input type="checkbox" checked={Boolean(mode & rb)} onChange={() => toggleBit(rb)} /></td>
                  <td><input type="checkbox" checked={Boolean(mode & wb)} onChange={() => toggleBit(wb)} /></td>
                  <td><input type="checkbox" checked={Boolean(mode & xb)} onChange={() => toggleBit(xb)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="np-row" style={{ marginTop: 8 }}>
            {[0o600, 0o644, 0o755, 0o700].map((preset) => (
              <button type="button" key={preset} onClick={() => setMode(preset)}>{preset.toString(8)}</button>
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
    <div className="np-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="np-modal"><NetPermPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="np-tbtn" title="CIDR & Chmod Lab" aria-label="CIDR & Chmod Lab" onClick={onOpen}>
      <NetIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __CCL2_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'chmod-cidr-lab: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'CIDR/Chmod',
      guide: [{ id: 'chmod-cidr-lab', order: 42, title: () => 'CIDR & Chmod Lab', description: () => 'IPv4 CIDR subnet calculator & interactive Unix chmod matrix', icon: NetIcon }],
    });
  }, 'chmod-cidr-lab: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <NetPermPanel />,
  )), 'chmod-cidr-lab: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'chmod-cidr-lab-modal', order: 64, inject: () => ({ store }) },
    ModalHost,
  )), 'chmod-cidr-lab: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'chmod-cidr-lab-trigger', order: 59, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'chmod-cidr-lab: trigger');
}

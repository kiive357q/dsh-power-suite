import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { buildFirewallRules, searchPorts } from './ports-core.mjs';

const PLUGIN_ID = 'dsh-network-port-atlas';
const TAB_KIND = 'network-port-atlas';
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

function CompassIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <polygon points="16 8 14 14 8 16 10 10 16 8" />
    </svg>
  );
}

function PortAtlasPanel({ onClose }) {
  const [query, setQuery] = useState('AI');
  const [selectedPort, setSelectedPort] = useState(11434);
  const hits = useMemo(() => searchPorts(query), [query]);
  const rules = useMemo(() => buildFirewallRules(selectedPort, { sourceCidr: '127.0.0.1' }), [selectedPort]);

  return (
    <div className="prt-panel">
      <div className="prt-head">
        <strong>Network &amp; AI Port Atlas</strong>
        {onClose && <button type="button" onClick={onClose}>×</button>}
      </div>

      <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search port (11434, 5432, 6333) or category (AI, DB, Obs)..." />

      <div className="prt-list">
        {hits.map((p) => (
          <div key={p.port} className="prt-item" onClick={() => setSelectedPort(p.port)}>
            <code>:{p.port}</code>
            <span className="prt-cat">{p.category}</span>
            <strong>{p.service}</strong>
            <small>{p.note}</small>
          </div>
        ))}
      </div>

      <pre className="prt-pre">{`# Port :${rules.port}\n${rules.ufw}\n${rules.powershell}\n${rules.inspectWin}`}</pre>
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="prt-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="prt-modal"><PortAtlasPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="prt-tbtn" title="Developer, DB & Local AI Port Atlas + Firewall Builder" aria-label="Port Atlas" onClick={onOpen}>
      <CompassIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __PORTS_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'network-port-atlas: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Port Atlas',
      guide: [{ id: 'network-port-atlas', order: 86, title: () => 'Network & AI Port Atlas', description: () => 'AI/DB/Cloud port reference & cross-OS UFW/PowerShell firewall builder', icon: CompassIcon }],
    });
  }, 'network-port-atlas: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <PortAtlasPanel />,
  )), 'network-port-atlas: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'network-port-atlas-modal', order: 108, inject: () => ({ store }) },
    ModalHost,
  )), 'network-port-atlas: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'network-port-atlas-trigger', order: 15, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'network-port-atlas: trigger');
}

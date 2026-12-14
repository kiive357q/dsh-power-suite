import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { generateCaddyfile, generateNginxConfig } from './proxy-core.mjs';

const PLUGIN_ID = 'dsh-nginx-caddy-gen';
const TAB_KIND = 'nginx-caddy-gen';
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

function RouterIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="14" width="18" height="6" rx="2" />
      <path d="M7 14V7M17 14V9M4.5 9.5L7 7l2.5 2.5" />
    </svg>
  );
}

function ProxyGenPanel({ onClose }) {
  const [domain, setDomain] = useState('llm.example.com');
  const [upstream, setUpstream] = useState('http://127.0.0.1:4000');
  const [tab, setTab] = useState('nginx');
  const [websocket, setWebsocket] = useState(true);
  const [sseStreaming, setSseStreaming] = useState(true);
  const [securityHeaders, setSecurityHeaders] = useState(true);
  const [tls, setTls] = useState(true);
  const [notice, setNotice] = useState('');

  const cfg = useMemo(
    () => (tab === 'nginx'
      ? generateNginxConfig({ domain, upstream, websocket, sseStreaming, securityHeaders, tls })
      : generateCaddyfile({ domain, upstream, sseStreaming, securityHeaders })),
    [tab, domain, upstream, websocket, sseStreaming, securityHeaders, tls],
  );

  const copyCfg = async () => {
    try {
      await navigator.clipboard.writeText(cfg);
      setNotice(`Copied ${tab} reverse-proxy config.`);
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="prx-panel">
      <div className="prx-head">
        <strong>Nginx &amp; Caddy Gen</strong>
        <div className="prx-row">
          <button type="button" className={tab === 'nginx' ? 'prx-primary' : ''} onClick={() => setTab('nginx')}>Nginx</button>
          <button type="button" className={tab === 'caddy' ? 'prx-primary' : ''} onClick={() => setTab('caddy')}>Caddy</button>
          <button type="button" onClick={copyCfg}>Copy</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="prx-grid">
        <input type="text" value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="Domain" />
        <input type="text" value={upstream} onChange={(e) => setUpstream(e.target.value)} placeholder="Upstream URL" />
      </div>

      <div className="prx-row">
        <label className="prx-chk"><input type="checkbox" checked={sseStreaming} onChange={(e) => setSseStreaming(e.target.checked)} /> SSE / LLM Streaming</label>
        <label className="prx-chk"><input type="checkbox" checked={securityHeaders} onChange={(e) => setSecurityHeaders(e.target.checked)} /> Security Headers</label>
        {tab === 'nginx' && (
          <>
            <label className="prx-chk"><input type="checkbox" checked={websocket} onChange={(e) => setWebsocket(e.target.checked)} /> WebSocket</label>
            <label className="prx-chk"><input type="checkbox" checked={tls} onChange={(e) => setTls(e.target.checked)} /> HTTPS TLS</label>
          </>
        )}
      </div>

      <pre className="prx-pre">{cfg}</pre>
      {notice && <div className="prx-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="prx-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="prx-modal"><ProxyGenPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="prx-tbtn" title="Nginx & Caddy Reverse-Proxy Generator (SSE/WebSocket/TLS)" aria-label="Proxy Gen" onClick={onOpen}>
      <RouterIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __PROXY_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'nginx-caddy-gen: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Nginx / Caddy',
      guide: [{ id: 'nginx-caddy-gen', order: 67, title: () => 'Nginx & Caddy Gen', description: () => 'WebSocket, SSE/LLM streaming & TLS-hardened reverse proxy builder', icon: RouterIcon }],
    });
  }, 'nginx-caddy-gen: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <ProxyGenPanel />,
  )), 'nginx-caddy-gen: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'nginx-caddy-gen-modal', order: 89, inject: () => ({ store }) },
    ModalHost,
  )), 'nginx-caddy-gen: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'nginx-caddy-gen-trigger', order: 34, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'nginx-caddy-gen: trigger');
}

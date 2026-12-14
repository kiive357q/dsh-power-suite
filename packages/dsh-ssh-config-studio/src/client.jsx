import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { auditSshConfig, buildSshTunnelCmd } from './ssh-core.mjs';

const PLUGIN_ID = 'dsh-ssh-config-studio';
const TAB_KIND = 'ssh-config-studio';
export const inject = ['slots'];

const SAMPLE_SSH = `Host *
  ServerAliveInterval 60
  ForwardAgent yes

Host prod-bastion
  HostName bastion.example.com
  User deploy
  Port 2222
  StrictHostKeyChecking no`;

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

function KeyLockIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="11" width="18" height="10" rx="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

function SshStudioPanel({ onClose }) {
  const [cfg, setCfg] = useState(SAMPLE_SSH);
  const [localPort, setLocalPort] = useState('15432');
  const [target, setTarget] = useState('127.0.0.1:5432');
  const [jumpHost, setJumpHost] = useState('prod-bastion');
  const [notice, setNotice] = useState('');

  const audit = useMemo(() => auditSshConfig(cfg), [cfg]);
  const tunnel = useMemo(() => buildSshTunnelCmd({ localPort, target, jumpHost }), [localPort, target, jumpHost]);

  const copyTunnel = async () => {
    try {
      await navigator.clipboard.writeText(tunnel);
      setNotice('Copied SSH tunnel command.');
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="ssh-panel">
      <div className="ssh-head">
        <strong>SSH Config &amp; Tunnel Studio</strong>
        <div className="ssh-row">
          <span className="ssh-score">{audit.score}/100 · {audit.hostCount} host(s)</span>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <textarea rows={7} value={cfg} onChange={(e) => setCfg(e.target.value)} spellCheck={false} />

      <div className="ssh-list">
        {!audit.findings.length ? (
          <div className="ssh-ok">No OpenSSH config security issues detected.</div>
        ) : (
          audit.findings.map((f, i) => (
            <div key={i} className={`ssh-item sev-${f.severity}`}>
              <b>{f.severity.toUpperCase()}</b> <code>{f.rule}</code> <span>L{f.line}: {f.message}</span>
            </div>
          ))
        )}
      </div>

      <div className="ssh-grid3">
        <input type="text" value={localPort} onChange={(e) => setLocalPort(e.target.value)} placeholder="Local port" />
        <input type="text" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="Remote target" />
        <input type="text" value={jumpHost} onChange={(e) => setJumpHost(e.target.value)} placeholder="Jump host" />
      </div>
      <div className="ssh-row">
        <code className="ssh-cmd">{tunnel}</code>
        <button type="button" className="ssh-primary" onClick={copyTunnel}>Copy</button>
      </div>
      {notice && <div className="ssh-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="ssh-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="ssh-modal"><SshStudioPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="ssh-tbtn" title="OpenSSH Config Security Auditor & Tunnel Builder" aria-label="SSH Studio" onClick={onOpen}>
      <KeyLockIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __SSH_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'ssh-config-studio: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'SSH Studio',
      guide: [{ id: 'ssh-config-studio', order: 71, title: () => 'SSH Config Studio', description: () => 'OpenSSH config MITM/ForwardAgent auditor & local port-forwarding builder', icon: KeyLockIcon }],
    });
  }, 'ssh-config-studio: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <SshStudioPanel />,
  )), 'ssh-config-studio: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'ssh-config-studio-modal', order: 93, inject: () => ({ store }) },
    ModalHost,
  )), 'ssh-config-studio: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'ssh-config-studio-trigger', order: 30, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'ssh-config-studio: trigger');
}

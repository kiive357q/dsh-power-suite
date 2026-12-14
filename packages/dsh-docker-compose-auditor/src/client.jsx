import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { auditComposeYaml } from './compose-core.mjs';

const PLUGIN_ID = 'dsh-docker-compose-auditor';
const TAB_KIND = 'docker-compose-auditor';
export const inject = ['slots'];

const SAMPLE_COMPOSE = `services:
  web:
    image: nginx:1.27-alpine
    restart: unless-stopped
    ports:
      - "8080:80"
    depends_on:
      - api
  api:
    image: node:latest
    ports:
      - "8080:4000"
    depends_on:
      - db
  db:
    image: postgres:16-alpine
    restart: unless-stopped`;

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

function LayersIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="12 2 2 7 12 12 22 7 12 2" />
      <polyline points="2 12 12 17 22 12" />
      <polyline points="2 17 12 22 22 17" />
    </svg>
  );
}

function ComposeAuditPanel({ onClose }) {
  const [yaml, setYaml] = useState(SAMPLE_COMPOSE);
  const res = useMemo(() => auditComposeYaml(yaml), [yaml]);

  return (
    <div className="cmp-panel">
      <div className="cmp-head">
        <strong>Compose Auditor</strong>
        <div className="cmp-row">
          <span className="cmp-score">{res.score}/100 · {res.serviceCount} svc</span>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <textarea rows={9} value={yaml} onChange={(e) => setYaml(e.target.value)} spellCheck={false} />

      {res.topology && <pre className="cmp-pre">{res.topology}</pre>}

      <div className="cmp-list">
        {!res.findings.length ? (
          <div className="cmp-ok">All checks passed (no port collisions, cycles, or risky mounts).</div>
        ) : (
          res.findings.map((f, i) => (
            <div key={i} className={`cmp-item sev-${f.severity}`}>
              <b>{f.severity.toUpperCase()}</b> <code>{f.rule}</code>
              <span>{f.message}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="cmp-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="cmp-modal"><ComposeAuditPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="cmp-tbtn" title="Docker Compose Port-Collision, Cycle & Security Auditor" aria-label="Compose Auditor" onClick={onOpen}>
      <LayersIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __COMPOSE_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'docker-compose-auditor: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Compose Audit',
      guide: [{ id: 'docker-compose-auditor', order: 63, title: () => 'Docker Compose Auditor', description: () => 'Port-collision detector, circular depends_on graph & security auditor', icon: LayersIcon }],
    });
  }, 'docker-compose-auditor: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <ComposeAuditPanel />,
  )), 'docker-compose-auditor: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'docker-compose-auditor-modal', order: 85, inject: () => ({ store }) },
    ModalHost,
  )), 'docker-compose-auditor: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'docker-compose-auditor-trigger', order: 38, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'docker-compose-auditor: trigger');
}

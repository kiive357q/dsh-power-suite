import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { auditDockerfile } from './docker-core.mjs';

const PLUGIN_ID = 'dsh-dockerfile-auditor';
const TAB_KIND = 'dockerfile-auditor';
export const inject = ['slots'];

const SAMPLE_DF = `FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .

FROM node:22-alpine
WORKDIR /app
COPY --from=builder /app .
USER node
HEALTHCHECK CMD wget -qO- http://127.0.0.1:3000/health || exit 1
CMD ["node", "server.js"]`;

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

function BoxIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
      <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
      <line x1="12" y1="22.08" x2="12" y2="12" />
    </svg>
  );
}

function DockerPanel({ onClose }) {
  const [file, setFile] = useState('');
  const [raw, setRaw] = useState(SAMPLE_DF);
  const [notice, setNotice] = useState('');

  const audit = useMemo(() => auditDockerfile(raw), [raw]);

  const loadFile = async () => {
    if (!file.trim()) return;
    const r = await fetch(`/docker-audit-api/read?file=${encodeURIComponent(file.trim())}`).then((x) => x.json());
    if (r.ok) {
      setRaw(r.raw);
      setNotice(`Loaded ${r.file}`);
    } else {
      setNotice(r.error || 'Read failed');
    }
  };

  return (
    <div className="dfa-panel">
      <div className="dfa-head">
        <strong>Dockerfile Auditor</strong>
        {onClose && <button type="button" onClick={onClose}>×</button>}
      </div>

      <div className="dfa-row" style={{ marginBottom: 6 }}>
        <input className="dfa-input" value={file} onChange={(e) => setFile(e.target.value)} placeholder="Optional path to Dockerfile..." />
        <button type="button" className="dfa-primary" onClick={loadFile}>Load</button>
      </div>

      <div className={`dfa-score grade-${audit.grade}`}>
        <div><b>{audit.score}/100</b> (Grade {audit.grade})</div>
        <small>Stages: {audit.stageCount} · Non-root: {audit.hasNonRootUser ? 'Yes' : 'No'}</small>
      </div>

      <textarea rows={7} value={raw} onChange={(e) => setRaw(e.target.value)} spellCheck={false} />

      <div className="dfa-list">
        {!audit.findings.length && <div className="dfa-ok">All security & image best-practice checks passed!</div>}
        {audit.findings.map((f, i) => (
          <div key={i} className={`dfa-item sev-${f.severity}`}>
            <b>[{f.severity.toUpperCase()}] {f.rule} (L{f.line})</b>
            <div>{f.message}</div>
          </div>
        ))}
      </div>
      {notice && <div className="dfa-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="dfa-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="dfa-modal"><DockerPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="dfa-tbtn" title="Dockerfile Security Auditor" aria-label="Dockerfile Auditor" onClick={onOpen}>
      <BoxIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __DFA_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'dockerfile-auditor: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Dockerfile',
      guide: [{ id: 'dockerfile-auditor', order: 41, title: () => 'Dockerfile Auditor', description: () => 'Offline Dockerfile security & best-practice static auditor', icon: BoxIcon }],
    });
  }, 'dockerfile-auditor: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <DockerPanel />,
  )), 'dockerfile-auditor: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'dockerfile-auditor-modal', order: 63, inject: () => ({ store }) },
    ModalHost,
  )), 'dockerfile-auditor: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'dockerfile-auditor-trigger', order: 60, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'dockerfile-auditor: trigger');
}

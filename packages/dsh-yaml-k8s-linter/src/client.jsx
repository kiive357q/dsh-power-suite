import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { auditYamlK8s } from './k8s-core.mjs';

const PLUGIN_ID = 'dsh-yaml-k8s-linter';
const TAB_KIND = 'yaml-k8s-linter';
export const inject = ['slots'];

const SAMPLE_K8S = `apiVersion: apps/v1
kind: Deployment
metadata:
  name: api-gateway
spec:
  replicas: 2
  template:
    spec:
      containers:
        - name: web
          image: nginx:latest
          env:
            - name: DB_PASSWORD
              value: hardcoded-demo`;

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

function HelmIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="12 2 20 6.5 20 17.5 12 22 4 17.5 4 6.5" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function K8sAuditPanel({ onClose }) {
  const [yaml, setYaml] = useState(SAMPLE_K8S);
  const res = useMemo(() => auditYamlK8s(yaml), [yaml]);

  return (
    <div className="k8s-panel">
      <div className="k8s-head">
        <strong>YAML &amp; K8s Linter</strong>
        <div className="k8s-row">
          <span className={`k8s-grade g-${res.grade.toLowerCase()}`}>
            Grade {res.grade} ({res.score}/100)
          </span>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <textarea rows={9} value={yaml} onChange={(e) => setYaml(e.target.value)} spellCheck={false} />

      <div className="k8s-stats">
        <span>Docs: {res.docCount}</span>
        <span>Resources: {res.resources.map((r) => `${r.kind}/${r.name}`).join(', ') || 'generic YAML'}</span>
        <span>Errors: {res.counts.error} · Warns: {res.counts.warn}</span>
      </div>

      <div className="k8s-list">
        {!res.findings.length ? (
          <div className="k8s-ok">No syntax or Kubernetes hardening issues found.</div>
        ) : (
          res.findings.map((f, i) => (
            <div key={i} className={`k8s-item sev-${f.severity}`}>
              <b>{f.severity.toUpperCase()}</b> <code>{f.rule}</code>
              {f.line ? <span className="k8s-ln">L{f.line}</span> : null}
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
    <div className="k8s-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="k8s-modal"><K8sAuditPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="k8s-tbtn" title="Offline YAML & Kubernetes Manifest Auditor" aria-label="K8s Linter" onClick={onOpen}>
      <HelmIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __K8S_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'yaml-k8s-linter: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'YAML / K8s',
      guide: [{ id: 'yaml-k8s-linter', order: 56, title: () => 'YAML & K8s Linter', description: () => 'YAML tab/duplicate-key linter & Kubernetes security hardening auditor', icon: HelmIcon }],
    });
  }, 'yaml-k8s-linter: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <K8sAuditPanel />,
  )), 'yaml-k8s-linter: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'yaml-k8s-linter-modal', order: 78, inject: () => ({ store }) },
    ModalHost,
  )), 'yaml-k8s-linter: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'yaml-k8s-linter-trigger', order: 45, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'yaml-k8s-linter: trigger');
}

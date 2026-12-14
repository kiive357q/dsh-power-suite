import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { auditSpfRecord, buildDmarcRecord } from './dns-core.mjs';

const PLUGIN_ID = 'dsh-dns-spf-dmarc-lab';
const TAB_KIND = 'dns-spf-dmarc-lab';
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

function MailShieldIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <polyline points="3 7 12 13 21 7" />
    </svg>
  );
}

function DnsAuthPanel({ onClose }) {
  const [spf, setSpf] = useState('v=spf1 ip4:203.0.113.0/24 include:_spf.google.com ptr +all');
  const [domain, setDomain] = useState('example.com');
  const [rua, setRua] = useState('dmarc-reports@example.com');
  const [policy, setPolicy] = useState('reject');

  const spfRes = useMemo(() => auditSpfRecord(spf), [spf]);
  const dmarc = useMemo(() => buildDmarcRecord({ domain, rua, policy }), [domain, rua, policy]);

  return (
    <div className="dns-panel">
      <div className="dns-head">
        <strong>DNS, SPF &amp; DMARC Lab</strong>
        {onClose && <button type="button" onClick={onClose}>×</button>}
      </div>

      <input type="text" value={spf} onChange={(e) => setSpf(e.target.value)} spellCheck={false} />
      <div className="dns-meta">
        SPF Direct Lookups: <b>{spfRes.directLookups}/10</b> · Status: <b>{spfRes.valid ? 'VALID' : 'ERROR'}</b>
      </div>
      <div className="dns-list">
        {spfRes.findings.map((f, i) => (
          <div key={i} className={`dns-item sev-${f.severity}`}>
            <b>{f.severity.toUpperCase()}</b> <code>{f.rule}</code> <span>{f.message}</span>
          </div>
        ))}
      </div>

      <div className="dns-row">
        <input type="text" value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="Domain" />
        <input type="text" value={rua} onChange={(e) => setRua(e.target.value)} placeholder="RUA email" />
        <select value={policy} onChange={(e) => setPolicy(e.target.value)}>
          <option value="none">p=none</option>
          <option value="quarantine">p=quarantine</option>
          <option value="reject">p=reject</option>
        </select>
      </div>
      <pre className="dns-pre">{`${dmarc.zoneLine}\n${dmarc.caaLine}`}</pre>
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="dns-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="dns-modal"><DnsAuthPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="dns-tbtn" title="DNS SPF, DMARC & CAA Security Lab" aria-label="DNS SPF DMARC" onClick={onOpen}>
      <MailShieldIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __DNS_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'dns-spf-dmarc-lab: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'DNS / DMARC',
      guide: [{ id: 'dns-spf-dmarc-lab', order: 91, title: () => 'DNS, SPF & DMARC Lab', description: () => 'RFC 7208 SPF 10-lookup auditor & DMARC/CAA zone record builder', icon: MailShieldIcon }],
    });
  }, 'dns-spf-dmarc-lab: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <DnsAuthPanel />,
  )), 'dns-spf-dmarc-lab: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'dns-spf-dmarc-lab-modal', order: 113, inject: () => ({ store }) },
    ModalHost,
  )), 'dns-spf-dmarc-lab: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'dns-spf-dmarc-lab-trigger', order: 10, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'dns-spf-dmarc-lab: trigger');
}

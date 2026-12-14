import React, { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

const PLUGIN_ID = 'dsh-dep-license-audit';
const TAB_KIND = 'dep-license-audit';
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

function ScaleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3v18M5 7h14M6 7l-3 7h6l-3-7zm12 0l-3 7h6l-3-7z" />
    </svg>
  );
}

function LicensePanel({ onClose }) {
  const [cwd, setCwd] = useState('');
  const [data, setData] = useState(null);
  const [notice, setNotice] = useState('');

  const scan = useCallback(async () => {
    try {
      const qs = cwd.trim() ? `?cwd=${encodeURIComponent(cwd.trim())}` : '';
      const r = await fetch(`/license-audit-api/audit${qs}`).then((x) => x.json());
      setData(r);
    } catch (e) {
      setNotice(`Error: ${e.message}`);
    }
  }, [cwd]);

  useEffect(() => { scan(); }, [scan]);

  const copyMd = async () => {
    if (!data?.markdown) return;
    try {
      await navigator.clipboard.writeText(data.markdown);
      setNotice('Copied SBOM License Markdown.');
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="dla-panel">
      <div className="dla-head">
        <strong>License Auditor</strong>
        <div className="dla-row">
          <button type="button" className="dla-primary" onClick={copyMd}>Copy SBOM</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="dla-row" style={{ marginBottom: 8 }}>
        <input className="dla-input" value={cwd} onChange={(e) => setCwd(e.target.value)} placeholder="Project folder with package.json (blank = cwd)" />
        <button type="button" onClick={scan}>Scan</button>
      </div>

      {!data?.ok ? (
        <p className="dla-muted">{data?.error || 'No package.json found.'}</p>
      ) : (
        <>
          <div className="dla-summary">
            <span><b>{data.projectName}</b> ({data.projectLicense})</span>
            <span>Permissive: <b className="ok">{data.countsByRisk.permissive}</b> · Copyleft: <b className="bad">{data.countsByRisk.strong_copyleft}</b> · Review: <b>{data.countsByRisk.review}</b></span>
          </div>
          <div className="dla-list">
            {!data.items.length && <div className="dla-muted">Zero direct dependencies (pure zero-bloat package!).</div>}
            {data.items.map((it) => (
              <div key={it.name} className={`dla-item risk-${it.risk}`}>
                <div><strong>{it.name}</strong> <small>({it.scope} · {it.installedVersion || it.spec})</small></div>
                <span>{it.license}</span>
              </div>
            ))}
          </div>
        </>
      )}
      {notice && <div className="dla-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="dla-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="dla-modal"><LicensePanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="dla-tbtn" title="Dependency License Auditor" aria-label="License Auditor" onClick={onOpen}>
      <ScaleIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __DLA_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'dep-license-audit: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Licenses',
      guide: [{ id: 'dep-license-audit', order: 44, title: () => 'License Auditor', description: () => 'Offline SPDX dependency license classifier & Markdown SBOM exporter', icon: ScaleIcon }],
    });
  }, 'dep-license-audit: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <LicensePanel />,
  )), 'dep-license-audit: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'dep-license-audit-modal', order: 66, inject: () => ({ store }) },
    ModalHost,
  )), 'dep-license-audit: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'dep-license-audit-trigger', order: 57, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'dep-license-audit: trigger');
}

import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { auditTsConfig } from './ts-core.mjs';

const PLUGIN_ID = 'dsh-tsconfig-eslint-auditor';
const TAB_KIND = 'tsconfig-eslint-auditor';
export const inject = ['slots'];

const SAMPLE_TS = `{
  // JSONC comments and trailing commas supported
  "compilerOptions": {
    "target": "ES5",
    "module": "ESNext",
    "moduleResolution": "node",
    "strict": false,
  }
}`;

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

function TsIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <path d="M7 9h6M10 9v8M17.5 11.5c0-1-.8-1.5-1.8-1.5s-1.7.5-1.7 1.4c0 2 3.5 1.2 3.5 3.6 0 1-.8 1.6-1.9 1.6-1.1 0-1.8-.5-2-1.4" />
    </svg>
  );
}

function TsAuditPanel({ onClose }) {
  const [src, setSrc] = useState(SAMPLE_TS);
  const [notice, setNotice] = useState('');

  const res = useMemo(() => {
    try { return { ok: true, data: auditTsConfig(src) }; }
    catch (e) { return { ok: false, error: e.message }; }
  }, [src]);

  const copyPatch = async () => {
    if (!res.ok) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify({ compilerOptions: res.data.recommendedPatch }, null, 2));
      setNotice('Copied recommended compilerOptions patch.');
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="tsa-panel">
      <div className="tsa-head">
        <strong>tsconfig Auditor</strong>
        <div className="tsa-row">
          {res.ok && <span className="tsa-badge">Grade {res.data.grade} ({res.data.score}/100)</span>}
          <button type="button" className="tsa-primary" onClick={copyPatch}>Copy Patch</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <textarea rows={8} value={src} onChange={(e) => setSrc(e.target.value)} spellCheck={false} />

      {!res.ok ? (
        <div className="tsa-err">JSONC parse error: {res.error}</div>
      ) : (
        <div className="tsa-list">
          {!res.data.findings.length ? (
            <div className="tsa-ok">Modern strict TypeScript configuration — 100/100!</div>
          ) : (
            res.data.findings.map((f, i) => (
              <div key={i} className={`tsa-item sev-${f.severity}`}>
                <b>{f.severity.toUpperCase()}</b> <code>{f.rule}</code>
                <span>{f.message}</span>
              </div>
            ))
          )}
        </div>
      )}
      {notice && <div className="tsa-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="tsa-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="tsa-modal"><TsAuditPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="tsa-tbtn" title="TypeScript tsconfig.json Strictness & ESM Auditor" aria-label="tsconfig Auditor" onClick={onOpen}>
      <TsIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __TS_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'tsconfig-eslint-auditor: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'tsconfig Audit',
      guide: [{ id: 'tsconfig-eslint-auditor', order: 75, title: () => 'tsconfig Auditor', description: () => 'JSONC tsconfig.json strictness, ESM moduleResolution & target grader', icon: TsIcon }],
    });
  }, 'tsconfig-eslint-auditor: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <TsAuditPanel />,
  )), 'tsconfig-eslint-auditor: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'tsconfig-eslint-auditor-modal', order: 97, inject: () => ({ store }) },
    ModalHost,
  )), 'tsconfig-eslint-auditor: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'tsconfig-eslint-auditor-trigger', order: 26, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'tsconfig-eslint-auditor: trigger');
}

import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { diffJson, toRfc6902Patch } from './jdiff-core.mjs';

const PLUGIN_ID = 'dsh-json-diff-patch';
const TAB_KIND = 'json-diff-patch';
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

function PatchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 3h5v5M8 21H3v-5M21 3l-7 7M3 21l7-7" />
    </svg>
  );
}

function JsonDiffPanel({ onClose }) {
  const [left, setLeft] = useState('{\n  "version": "0.1.0",\n  "mode": "balanced",\n  "ports": [4000, 4010]\n}');
  const [right, setRight] = useState('{\n  "mode": "strict",\n  "version": "0.2.0",\n  "ports": [4000, 4010, 8000],\n  "audit": true\n}');
  const [notice, setNotice] = useState('');

  const res = useMemo(() => {
    try {
      const ops = diffJson(JSON.parse(left), JSON.parse(right));
      return { ok: true, ops, patch: JSON.stringify(toRfc6902Patch(ops), null, 2) };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }, [left, right]);

  const copyPatch = async () => {
    if (!res.ok) return;
    try {
      await navigator.clipboard.writeText(res.patch);
      setNotice(`Copied RFC 6902 JSON Patch (${res.ops.length} op(s)).`);
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="jdp-panel">
      <div className="jdp-head">
        <strong>Semantic JSON Diff</strong>
        <div className="jdp-row">
          <button type="button" className="jdp-primary" onClick={copyPatch}>Copy RFC 6902</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="jdp-grid2">
        <textarea rows={6} value={left} onChange={(e) => setLeft(e.target.value)} spellCheck={false} />
        <textarea rows={6} value={right} onChange={(e) => setRight(e.target.value)} spellCheck={false} />
      </div>

      {!res.ok ? (
        <div className="jdp-err">Parse error: {res.error}</div>
      ) : !res.ops.length ? (
        <div className="jdp-ok">Semantically identical (key order ignored).</div>
      ) : (
        <>
          <div className="jdp-list">
            {res.ops.map((o, i) => (
              <div key={i} className={`jdp-op op-${o.op}`}>
                <b>{o.op.toUpperCase()}</b> <code>{o.path}</code>
                <span>{o.op === 'replace' ? `${JSON.stringify(o.oldValue)} → ${JSON.stringify(o.value)}` : o.op === 'add' ? JSON.stringify(o.value) : JSON.stringify(o.oldValue)}</span>
              </div>
            ))}
          </div>
          <pre className="jdp-pre">{res.patch}</pre>
        </>
      )}
      {notice && <div className="jdp-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="jdp-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="jdp-modal"><JsonDiffPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="jdp-tbtn" title="Semantic JSON Diff & RFC 6902 Patch" aria-label="JSON Diff" onClick={onOpen}>
      <PatchIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __JDP_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'json-diff-patch: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'JSON Diff',
      guide: [{ id: 'json-diff-patch', order: 46, title: () => 'Semantic JSON Diff', description: () => 'Order-independent JSON diff & RFC 6902 JSON Patch generator', icon: PatchIcon }],
    });
  }, 'json-diff-patch: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <JsonDiffPanel />,
  )), 'json-diff-patch: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'json-diff-patch-modal', order: 68, inject: () => ({ store }) },
    ModalHost,
  )), 'json-diff-patch: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'json-diff-patch-trigger', order: 55, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'json-diff-patch: trigger');
}

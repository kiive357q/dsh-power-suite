import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { analyzeHar, sanitizeHar } from './har-core.mjs';

const PLUGIN_ID = 'dsh-har-waterfall-analyzer';
const TAB_KIND = 'har-waterfall-analyzer';
export const inject = ['slots'];

const SAMPLE_HAR = JSON.stringify({
  log: {
    version: '1.2',
    entries: [
      {
        time: 420.5,
        request: { method: 'POST', url: 'https://api.example.com/v1/chat', headers: [{ name: 'Authorization', value: 'Bearer demo_tok' }], cookies: [{ name: 'sid', value: '123' }] },
        response: { status: 200, bodySize: 18400, headers: [] },
      },
      {
        time: 38.2,
        request: { method: 'GET', url: 'https://api.example.com/v1/models', headers: [] },
        response: { status: 200, bodySize: 1200, headers: [] },
      },
    ],
  },
}, null, 2);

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

function WaterfallIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="4" y1="6" x2="12" y2="6" />
      <line x1="8" y1="12" x2="18" y2="12" />
      <line x1="13" y1="18" x2="21" y2="18" />
    </svg>
  );
}

function HarAnalyzerPanel({ onClose }) {
  const [src, setSrc] = useState(SAMPLE_HAR);
  const [notice, setNotice] = useState('');

  const res = useMemo(() => {
    try { return { ok: true, data: analyzeHar(src) }; }
    catch (e) { return { ok: false, error: e.message }; }
  }, [src]);

  const copySanitized = async () => {
    try {
      const clean = sanitizeHar(src);
      await navigator.clipboard.writeText(clean.sanitizedJson);
      setNotice(`Copied sanitized HAR (${clean.redactedCount} secret header/cookie field(s) redacted).`);
    } catch (e) {
      setNotice(`Error: ${e.message}`);
    }
  };

  return (
    <div className="har-panel">
      <div className="har-head">
        <strong>HAR Waterfall &amp; Sanitizer</strong>
        <div className="har-row">
          <button type="button" className="har-primary" onClick={copySanitized}>Copy Sanitized HAR</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <textarea rows={7} value={src} onChange={(e) => setSrc(e.target.value)} spellCheck={false} />

      {!res.ok ? (
        <div className="har-err">HAR JSON error: {res.error}</div>
      ) : (
        <>
          <div className="har-stats">
            <span>Requests: <b>{res.data.totalRequests}</b></span>
            <span>Payload: <b>{res.data.totalKb} KiB</b></span>
            <span>4xx/5xx: <b>{res.data.statusClasses['4xx'] + res.data.statusClasses['5xx']}</b></span>
            <span className={res.data.secretHeaderHits ? 'har-warn' : 'har-ok'}>
              Auth/Cookies: {res.data.secretHeaderHits}
            </span>
          </div>
          <div className="har-list">
            {res.data.slowest.map((r) => (
              <div key={r.index} className="har-item">
                <b>{r.timeMs}ms</b>
                <code>{r.status}</code>
                <span>{r.method}</span>
                <small>{r.url}</small>
              </div>
            ))}
          </div>
        </>
      )}
      {notice && <div className="har-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="har-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="har-modal"><HarAnalyzerPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="har-tbtn" title="Offline HAR Performance Analyzer & Privacy Sanitizer" aria-label="HAR Analyzer" onClick={onOpen}>
      <WaterfallIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __HAR_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'har-waterfall-analyzer: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'HAR Lab',
      guide: [{ id: 'har-waterfall-analyzer', order: 87, title: () => 'HAR Waterfall & Sanitizer', description: () => 'Slowest-request profiler & cookie/Authorization scrubber for .har files', icon: WaterfallIcon }],
    });
  }, 'har-waterfall-analyzer: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <HarAnalyzerPanel />,
  )), 'har-waterfall-analyzer: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'har-waterfall-analyzer-modal', order: 109, inject: () => ({ store }) },
    ModalHost,
  )), 'har-waterfall-analyzer: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'har-waterfall-analyzer-trigger', order: 14, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'har-waterfall-analyzer: trigger');
}

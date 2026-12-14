import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { cleanTrackingUrl, parseUrlBreakdown } from './url-core.mjs';

const PLUGIN_ID = 'dsh-url-query-studio';
const TAB_KIND = 'url-query-studio';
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

function LinkIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

function UrlStudioPanel({ onClose }) {
  const [raw, setRaw] = useState('https://api.example.com:8443/v2/search?q=deepseek+harness&utm_source=newsletter&fbclid=xyz123&page=2#results');
  const [notice, setNotice] = useState('');

  const state = useMemo(() => {
    try {
      return { ok: true, parsed: parseUrlBreakdown(raw), cleaned: cleanTrackingUrl(raw, { sortParams: true }) };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }, [raw]);

  const applyClean = () => {
    if (!state.ok) return;
    setRaw(state.cleaned.cleanUrl);
    setNotice(`Removed ${state.cleaned.removedCount} tracker parameter(s) and sorted query.`);
  };

  const copyClean = async () => {
    if (!state.ok) return;
    try {
      await navigator.clipboard.writeText(state.cleaned.cleanUrl);
      setNotice('Copied cleaned URL.');
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="url-panel">
      <div className="url-head">
        <strong>URL &amp; Query Studio</strong>
        <div className="url-row">
          <button type="button" onClick={applyClean}>Strip Trackers</button>
          <button type="button" className="url-primary" onClick={copyClean}>Copy Clean</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <textarea rows={3} value={raw} onChange={(e) => setRaw(e.target.value)} spellCheck={false} />

      {!state.ok ? (
        <div className="url-err">Invalid URL: {state.error}</div>
      ) : (
        <>
          <div className="url-meta">
            <span>Scheme: <code>{state.parsed.protocol}</code></span>
            <span>Host: <code>{state.parsed.hostname}</code></span>
            {state.parsed.port && <span>Port: <code>{state.parsed.port}</code></span>}
            <span>Path: <code>{state.parsed.pathname}</code></span>
            {state.parsed.hash && <span>Hash: <code>{state.parsed.hash}</code></span>}
          </div>

          {state.parsed.warnings.length > 0 && (
            <div className="url-warn">{state.parsed.warnings.join(' · ')}</div>
          )}

          <div className="url-list">
            {!state.parsed.params.length ? (
              <div className="url-empty">No query parameters.</div>
            ) : (
              state.parsed.params.map((kv, i) => (
                <div key={i} className={`url-item ${kv.isTracker ? 'is-trk' : ''}`}>
                  <code>{kv.key}</code>
                  <span>=</span>
                  <code className="url-val">{kv.value}</code>
                  {kv.isTracker && <b className="url-badge">TRACKER</b>}
                </div>
              ))
            )}
          </div>
        </>
      )}
      {notice && <div className="url-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="url-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="url-modal"><UrlStudioPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="url-tbtn" title="URL Breakdown Inspector & Tracker Stripper" aria-label="URL Studio" onClick={onOpen}>
      <LinkIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __URL_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'url-query-studio: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'URL Studio',
      guide: [{ id: 'url-query-studio', order: 57, title: () => 'URL & Query Studio', description: () => 'RFC 3986 URL inspector, UTM/tracker stripper & IDN/credential guard', icon: LinkIcon }],
    });
  }, 'url-query-studio: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <UrlStudioPanel />,
  )), 'url-query-studio: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'url-query-studio-modal', order: 79, inject: () => ({ store }) },
    ModalHost,
  )), 'url-query-studio: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'url-query-studio-trigger', order: 44, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'url-query-studio: trigger');
}

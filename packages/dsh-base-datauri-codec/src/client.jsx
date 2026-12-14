import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { encodeDataUri, escapeHtmlEntities, inspectDataUri, toHexDump, unescapeHtmlEntities } from './codec-core.mjs';

const PLUGIN_ID = 'dsh-base-datauri-codec';
const TAB_KIND = 'base-datauri-codec';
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

function BinaryIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="4" width="6" height="7" rx="1" />
      <rect x="14" y="13" width="6" height="7" rx="1" />
      <path d="M16 4v7M6 13v7" />
    </svg>
  );
}

function CodecLabPanel({ onClose }) {
  const [tab, setTab] = useState('hex');
  const [input, setInput] = useState('Hello DSH 🚀 UTF-8');
  const [mime, setMime] = useState('text/plain;charset=utf-8');
  const [dataUriInput, setDataUriInput] = useState('data:application/json;base64,eyJvayI6dHJ1ZX0=');

  const hex = useMemo(() => toHexDump(input), [input]);
  const encodedUri = useMemo(() => encodeDataUri(input, mime, true), [input, mime]);
  const parsedUri = useMemo(() => {
    try { return { ok: true, data: inspectDataUri(dataUriInput) }; }
    catch (e) { return { ok: false, error: e.message }; }
  }, [dataUriInput]);

  return (
    <div className="cod-panel">
      <div className="cod-head">
        <strong>Hex, Entity &amp; Data-URI</strong>
        <div className="cod-row">
          {['hex', 'html', 'datauri'].map((t) => (
            <button key={t} type="button" className={tab === t ? 'cod-primary' : ''} onClick={() => setTab(t)}>
              {t.toUpperCase()}
            </button>
          ))}
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      {tab === 'hex' && (
        <>
          <textarea rows={3} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} />
          <div className="cod-meta">UTF-8 length: <b>{hex.byteLength}</b> bytes</div>
          <pre className="cod-pre">{hex.dump}</pre>
        </>
      )}

      {tab === 'html' && (
        <>
          <textarea rows={3} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} />
          <div className="cod-meta">Escaped:</div>
          <pre className="cod-pre">{escapeHtmlEntities(input)}</pre>
          <div className="cod-meta">Unescaped:</div>
          <pre className="cod-pre">{unescapeHtmlEntities(input)}</pre>
        </>
      )}

      {tab === 'datauri' && (
        <>
          <div className="cod-row">
            <input type="text" value={mime} onChange={(e) => setMime(e.target.value)} placeholder="MIME type" />
          </div>
          <textarea rows={2} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} />
          <pre className="cod-pre">{encodedUri}</pre>
          <div className="cod-meta">Inspect Data URI:</div>
          <textarea rows={2} value={dataUriInput} onChange={(e) => setDataUriInput(e.target.value)} spellCheck={false} />
          {parsedUri.ok ? (
            <pre className="cod-pre">
              {`MIME: ${parsedUri.data.mime}\nBytes: ${parsedUri.data.byteLength} (base64=${parsedUri.data.isBase64})\n${parsedUri.data.decodedText ?? '[binary payload]'}`}
            </pre>
          ) : (
            <div className="cod-err">{parsedUri.error}</div>
          )}
        </>
      )}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="cod-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="cod-modal"><CodecLabPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="cod-tbtn" title="UTF-8 Hex Dump, HTML Entities & Data-URI Codec" aria-label="Hex DataURI" onClick={onOpen}>
      <BinaryIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __CODEC_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'base-datauri-codec: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Hex & DataURI',
      guide: [{ id: 'base-datauri-codec', order: 65, title: () => 'Hex, Entity & Data-URI', description: () => 'xxd-style UTF-8 hex dump, HTML entity & Data-URI encoder/decoder', icon: BinaryIcon }],
    });
  }, 'base-datauri-codec: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <CodecLabPanel />,
  )), 'base-datauri-codec: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'base-datauri-codec-modal', order: 87, inject: () => ({ store }) },
    ModalHost,
  )), 'base-datauri-codec: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'base-datauri-codec-trigger', order: 36, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'base-datauri-codec: trigger');
}

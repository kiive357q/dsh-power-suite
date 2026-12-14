import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { analyzeJsonl, extractFieldValues, jsonlToJsonArray } from './jsonl-core.mjs';

const PLUGIN_ID = 'dsh-json-lines-studio';
const TAB_KIND = 'json-lines-studio';
export const inject = ['slots'];

const SAMPLE_JSONL = `{"id":"s1","messages":[{"role":"user","content":"Explain ACID"},{"role":"assistant","content":"Atomicity, Consistency, Isolation, Durability."}]}
{"id":"s2","messages":[{"role":"user","content":"2+2?"},{"role":"assistant","content":"4"}]}`;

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

function StreamIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="4" y1="6" x2="20" y2="6" />
      <line x1="4" y1="12" x2="16" y2="12" />
      <line x1="4" y1="18" x2="18" y2="18" />
    </svg>
  );
}

function JsonlPanel({ onClose }) {
  const [text, setText] = useState(SAMPLE_JSONL);
  const [field, setField] = useState('id');
  const [notice, setNotice] = useState('');

  const analysis = useMemo(() => analyzeJsonl(text), [text]);
  const extracted = useMemo(() => extractFieldValues(analysis.records, field), [analysis.records, field]);

  const copyArray = async () => {
    try {
      await navigator.clipboard.writeText(jsonlToJsonArray(text));
      setNotice(`Copied JSON array (${analysis.recordCount} records).`);
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="jnl-panel">
      <div className="jnl-head">
        <strong>JSONL / SFT Studio</strong>
        <div className="jnl-row">
          <button type="button" className="jnl-primary" onClick={copyArray}>Copy JSON Array</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />

      <div className="jnl-stats">
        <span className={analysis.valid ? 'jnl-ok' : 'jnl-err'}>
          {analysis.valid ? 'VALID JSONL' : `${analysis.errorCount} Error(s)`}
        </span>
        <span>Records: <b>{analysis.recordCount}</b></span>
        <span>~Tokens: <b>{analysis.approxTokens}</b></span>
        {analysis.sftRecords > 0 && <span>SFT Chats: <b>{analysis.sftRecords}</b></span>}
      </div>

      {analysis.errors.length > 0 && (
        <div className="jnl-errbox">
          {analysis.errors.slice(0, 5).map((e) => `L${e.line}: ${e.error}`).join(' · ')}
        </div>
      )}

      <div className="jnl-row">
        <input type="text" value={field} onChange={(e) => setField(e.target.value)} placeholder="Extract dot field (e.g. id or messages.0.role)" />
      </div>
      <pre className="jnl-pre">{JSON.stringify(extracted.slice(0, 30), null, 2)}</pre>
      {notice && <div className="jnl-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="jnl-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="jnl-modal"><JsonlPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="jnl-tbtn" title="Offline JSONL / NDJSON & SFT Dataset Studio" aria-label="JSONL Studio" onClick={onOpen}>
      <StreamIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __JSONL_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'json-lines-studio: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'JSONL Studio',
      guide: [{ id: 'json-lines-studio', order: 70, title: () => 'JSONL / SFT Studio', description: () => 'NDJSON/JSONL validator, LLM SFT chat dataset auditor & array converter', icon: StreamIcon }],
    });
  }, 'json-lines-studio: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <JsonlPanel />,
  )), 'json-lines-studio: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'json-lines-studio-modal', order: 92, inject: () => ({ store }) },
    ModalHost,
  )), 'json-lines-studio: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'json-lines-studio-trigger', order: 31, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'json-lines-studio: trigger');
}

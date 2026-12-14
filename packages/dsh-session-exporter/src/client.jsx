import React, { useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { exportAsHtml, exportAsJson, exportAsMarkdown, normalizeMessages } from './exporter.mjs';

const PLUGIN_ID = 'dsh-session-exporter';
const TAB_KIND = 'session-exporter';
export const inject = ['slots', 'sessions'];

function makeModalStore() {
  let open = false;
  const ls = new Set();
  return {
    getSnapshot: () => open,
    subscribe: (fn) => { ls.add(fn); return () => ls.delete(fn); },
    toggle: () => { open = !open; ls.forEach((fn) => fn()); },
    close: () => { open = false; ls.forEach((fn) => fn()); },
  };
}

function makeTranscriptStore(ctx) {
  let state = { title: 'DSH Session', entries: [] };
  let binding;
  let offBinding = () => {};
  const ls = new Set();
  const emit = () => { ls.forEach((fn) => fn()); };
  const sync = () => {
    try {
      const list = ctx.sessions?.list?.getSnapshot?.()?.byId ?? {};
      const item = Object.values(list).find((x) => (x?.retainedBy?.mainView ?? 0) > 0);
      const id = item?.id;
      const next = id ? ctx.sessions?.binding?.(id) : undefined;
      if (next !== binding) {
        offBinding();
        binding = next;
        offBinding = binding?.eventSource?.subscribe?.(sync) ?? (() => {});
      }
      state = {
        title: item?.displayTitle || item?.title || 'DSH Session',
        entries: binding?.eventSource?.getSnapshot?.()?.entries ?? [],
      };
      emit();
    } catch {}
  };
  const offList = ctx.sessions?.list?.subscribe?.(sync) ?? (() => {});
  sync();
  return {
    getSnapshot: () => state,
    subscribe: (fn) => { ls.add(fn); return () => ls.delete(fn); },
    dispose: () => { offList(); offBinding(); ls.clear(); },
  };
}

function ExportIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

function ExporterPanel({ transcriptStore, onClose }) {
  const snap = useSyncExternalStore(transcriptStore.subscribe, transcriptStore.getSnapshot, transcriptStore.getSnapshot);
  const [format, setFormat] = useState('md');
  const [theme, setTheme] = useState('dark');
  const [includeTools, setIncludeTools] = useState(false);
  const [redact, setRedact] = useState(true);
  const [notice, setNotice] = useState('');

  const opts = { title: snap.title, includeTools, redact, theme };
  const msgCount = normalizeMessages(snap.entries, { includeTools, redact }).length;
  const output = format === 'html'
    ? exportAsHtml(snap.entries, opts)
    : format === 'json'
      ? exportAsJson(snap.entries, opts)
      : exportAsMarkdown(snap.entries, opts);

  const downloadFile = () => {
    const mime = format === 'html' ? 'text/html' : format === 'json' ? 'application/json' : 'text/markdown';
    const blob = new Blob([output], { type: `${mime};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${snap.title.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').slice(0, 40) || 'session'}.${format}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice(`Downloaded ${a.download}`);
  };

  const copyOut = async () => {
    try {
      await navigator.clipboard.writeText(output);
      setNotice(`Copied ${format.toUpperCase()} (${msgCount} messages) to clipboard.`);
    } catch {}
  };

  const saveToDisk = async () => {
    try {
      const r = await fetch('/session-exporter-api/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...opts, format, entries: snap.entries }),
      }).then((x) => x.json());
      setNotice(r.ok ? `Saved to ${r.filename} (${r.bytes} B)` : `Save error: ${r.error}`);
    } catch (e) {
      setNotice(`Save failed: ${e.message}`);
    }
  };

  return (
    <div className="se-panel">
      <div className="se-head">
        <strong>Session Exporter</strong>
        {onClose && <button type="button" onClick={onClose}>×</button>}
      </div>

      <div className="se-meta">Active: <b>{snap.title}</b> ({msgCount} messages)</div>

      <div className="se-row">
        <select value={format} onChange={(e) => setFormat(e.target.value)}>
          <option value="md">Markdown (.md)</option>
          <option value="html">Standalone HTML (.html)</option>
          <option value="json">Structured JSON (.json)</option>
        </select>
        {format === 'html' && (
          <select value={theme} onChange={(e) => setTheme(e.target.value)}>
            <option value="dark">Dark Theme</option>
            <option value="light">Light Theme</option>
          </select>
        )}
      </div>

      <label className="se-check"><input type="checkbox" checked={redact} onChange={(e) => setRedact(e.target.checked)} /><span>Auto-redact API keys, tokens & PEM private keys</span></label>
      <label className="se-check"><input type="checkbox" checked={includeTools} onChange={(e) => setIncludeTools(e.target.checked)} /><span>Include tool call outputs</span></label>

      <div className="se-row" style={{ margin: '8px 0' }}>
        <button type="button" className="se-primary" onClick={downloadFile}>Download</button>
        <button type="button" onClick={copyOut}>Copy</button>
        <button type="button" onClick={saveToDisk}>Save Local</button>
      </div>

      <pre className="se-pre">{output.slice(0, 3000)}</pre>
      {notice && <div className="se-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store, transcriptStore }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="se-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="se-modal"><ExporterPanel transcriptStore={transcriptStore} onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="se-tbtn" title="Export Session (MD / HTML / JSON)" aria-label="Session Exporter" onClick={onOpen}>
      <ExportIcon />
    </button>
  );
}

export function apply(ctx) {
  const modal = makeModalStore();
  const transcriptStore = makeTranscriptStore(ctx);
  ctx.effect(() => () => transcriptStore.dispose(), 'session-exporter: cleanup');

  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __SE_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'session-exporter: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Export',
      guide: [{ id: 'session-exporter', order: 25, title: () => 'Session Exporter', description: () => 'Export conversations to Markdown, HTML or JSON with secret redaction', icon: ExportIcon }],
    });
  }, 'session-exporter: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <ExporterPanel transcriptStore={transcriptStore} />,
  )), 'session-exporter: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'session-exporter-modal', order: 47, inject: () => ({ store: modal, transcriptStore }) },
    ModalHost,
  )), 'session-exporter: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'session-exporter-trigger', order: 76, inject: () => ({ onOpen: modal.toggle }) },
    ToolbarBtn,
  )), 'session-exporter: trigger');
}

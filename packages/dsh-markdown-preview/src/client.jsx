import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { buildStandaloneHtml, computeDocStats, extractToc, renderMarkdownHtml } from './md-core.mjs';

const PLUGIN_ID = 'dsh-markdown-preview';
const TAB_KIND = 'markdown-preview';
export const inject = ['slots'];

const SAMPLE_MD = `# Architecture Summary

Fast **offline** previewer with zero CDN calls.

| Component | Runtime | Status |
| --- | --- | --- |
| Parser | Pure JS | Active |
| HTML Export | Dark/Light | Ready |

> All HTML tags in source Markdown are strictly escaped to prevent XSS.
`;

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

function DocIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="8" y1="13" x2="16" y2="13" />
      <line x1="8" y1="17" x2="13" y2="17" />
    </svg>
  );
}

function MdPanel({ onClose }) {
  const [filePath, setFilePath] = useState('');
  const [markdown, setMarkdown] = useState(SAMPLE_MD);
  const [tab, setTab] = useState('preview');
  const [notice, setNotice] = useState('');

  const html = useMemo(() => renderMarkdownHtml(markdown), [markdown]);
  const toc = useMemo(() => extractToc(markdown), [markdown]);
  const stats = useMemo(() => computeDocStats(markdown), [markdown]);

  const loadFile = async () => {
    if (!filePath.trim()) return;
    const r = await fetch(`/md-preview-api/read?file=${encodeURIComponent(filePath.trim())}`).then((x) => x.json());
    if (r.ok) {
      setMarkdown(r.markdown);
      setNotice(`Loaded ${r.file}`);
    } else {
      setNotice(`Load error: ${r.error}`);
    }
  };

  const downloadHtml = (theme) => {
    const doc = buildStandaloneHtml(markdown, { title: toc[0]?.text || 'Document', theme });
    const blob = new Blob([doc], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `preview-${theme}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setNotice(`Exported standalone ${theme} HTML.`);
  };

  return (
    <div className="mdp-panel">
      <div className="mdp-head">
        <strong>Markdown Preview</strong>
        <div className="mdp-row">
          <button type="button" onClick={() => downloadHtml('dark')}>Dark HTML</button>
          <button type="button" onClick={() => downloadHtml('light')}>Light HTML</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="mdp-row" style={{ marginBottom: 6 }}>
        <input className="mdp-input" value={filePath} onChange={(e) => setFilePath(e.target.value)} placeholder="Optional local .md file path..." />
        <button type="button" className="mdp-primary" onClick={loadFile}>Load</button>
      </div>

      <div className="mdp-tabs">
        <button type="button" aria-pressed={tab === 'preview'} onClick={() => setTab('preview')}>Preview</button>
        <button type="button" aria-pressed={tab === 'edit'} onClick={() => setTab('edit')}>Source</button>
        <button type="button" aria-pressed={tab === 'toc'} onClick={() => setTab('toc')}>TOC ({toc.length})</button>
      </div>

      <div className="mdp-meta">
        {stats.lines} lines · {stats.words} words · {stats.cjk} CJK · ~{stats.readingMinutes} min read
      </div>

      {tab === 'edit' && (
        <textarea rows={10} value={markdown} onChange={(e) => setMarkdown(e.target.value)} />
      )}
      {tab === 'preview' && (
        <div className="mdp-render" dangerouslySetInnerHTML={{ __html: html }} />
      )}
      {tab === 'toc' && (
        <div className="mdp-toc">
          {!toc.length && <small>No headings found.</small>}
          {toc.map((h, i) => (
            <div key={i} style={{ paddingLeft: (h.level - 1) * 12 }}>• {h.text}</div>
          ))}
        </div>
      )}
      {notice && <div className="mdp-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="mdp-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="mdp-modal"><MdPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="mdp-tbtn" title="Markdown Preview & TOC" aria-label="Markdown Preview" onClick={onOpen}>
      <DocIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __MDP_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'markdown-preview: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'MD Preview',
      guide: [{ id: 'markdown-preview', order: 30, title: () => 'Markdown Preview', description: () => 'Offline XSS-safe Markdown previewer, TOC outline & HTML exporter', icon: DocIcon }],
    });
  }, 'markdown-preview: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <MdPanel />,
  )), 'markdown-preview: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'markdown-preview-modal', order: 52, inject: () => ({ store }) },
    ModalHost,
  )), 'markdown-preview: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'markdown-preview-trigger', order: 71, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'markdown-preview: trigger');
}

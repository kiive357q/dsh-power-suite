import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { buildEndpointSnippets, parseOpenApiSpec } from './openapi-core.mjs';

const PLUGIN_ID = 'dsh-openapi-explorer';
const TAB_KIND = 'openapi-explorer';
export const inject = ['slots'];

const SAMPLE_SPEC = JSON.stringify({
  openapi: '3.0.3',
  info: { title: 'Win-AI-Gateway API', version: '0.2.0' },
  servers: [{ url: 'http://127.0.0.1:4000' }],
  paths: {
    '/sys/health': { get: { tags: ['system'], summary: 'Gateway health & hardware tiers', responses: { '200': {} } } },
    '/v1/chat/completions': { post: { tags: ['openai'], summary: 'Chat completion inference', requestBody: { content: { 'application/json': {} } }, responses: { '200': {}, '403': {} } } },
    '/v1/embeddings': { post: { tags: ['openai'], summary: 'Generate embeddings', requestBody: { content: { 'application/json': {} } }, responses: { '200': {} } } },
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

function ApiIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 12h16M12 4l8 8-8 8" />
    </svg>
  );
}

function OpenApiPanel({ onClose }) {
  const [file, setFile] = useState('');
  const [raw, setRaw] = useState(SAMPLE_SPEC);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [showRaw, setShowRaw] = useState(false);
  const [notice, setNotice] = useState('');

  const parsed = useMemo(() => {
    try { return { ok: true, ...parseOpenApiSpec(raw) }; } catch (e) { return { ok: false, error: e.message }; }
  }, [raw]);

  const filtered = useMemo(() => {
    if (!parsed.ok) return [];
    const q = query.trim().toLowerCase();
    if (!q) return parsed.endpoints;
    return parsed.endpoints.filter((e) => `${e.method} ${e.path} ${e.summary} ${e.tags.join(' ')}`.toLowerCase().includes(q));
  }, [parsed, query]);

  const active = filtered.find((e) => e.id === selectedId) || filtered[0] || null;
  const snippets = active && parsed.ok ? buildEndpointSnippets(active, parsed.baseUrl) : null;

  const loadFile = async () => {
    if (!file.trim()) return;
    const r = await fetch(`/openapi-api/read?file=${encodeURIComponent(file.trim())}`).then((x) => x.json());
    if (r.ok) {
      setRaw(r.raw);
      setNotice(`Loaded ${r.title} (${r.endpointCount} endpoints).`);
    } else {
      setNotice(r.error || 'Read failed');
    }
  };

  const copy = async (txt, msg) => {
    try {
      await navigator.clipboard.writeText(txt);
      setNotice(msg);
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="oae-panel">
      <div className="oae-head">
        <strong>OpenAPI Explorer</strong>
        <div className="oae-row">
          <button type="button" onClick={() => setShowRaw((v) => !v)}>{showRaw ? 'Endpoints' : 'Edit JSON'}</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="oae-row" style={{ marginBottom: 6 }}>
        <input className="oae-input" value={file} onChange={(e) => setFile(e.target.value)} placeholder="Optional path to openapi.json..." />
        <button type="button" className="oae-primary" onClick={loadFile}>Load</button>
      </div>

      {showRaw ? (
        <textarea rows={10} value={raw} onChange={(e) => setRaw(e.target.value)} spellCheck={false} />
      ) : !parsed.ok ? (
        <div className="oae-err">{parsed.error}</div>
      ) : (
        <>
          <div className="oae-meta"><b>{parsed.title}</b> v{parsed.version} · {parsed.endpointCount} endpoint(s) · <code>{parsed.baseUrl}</code></div>
          <input className="oae-input" style={{ width: '100%', marginBottom: 6 }} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter endpoints..." />
          <div className="oae-list">
            {filtered.map((ep) => (
              <button type="button" key={ep.id} className={`oae-item ${active?.id === ep.id ? 'active' : ''}`} onClick={() => setSelectedId(ep.id)}>
                <span className={`oae-m m-${ep.method.toLowerCase()}`}>{ep.method}</span>
                <code>{ep.path}</code>
              </button>
            ))}
          </div>
          {active && snippets && (
            <div className="oae-detail">
              <div className="oae-head" style={{ marginBottom: 4 }}>
                <strong>{active.method} {active.path}</strong>
                <div className="oae-row">
                  <button type="button" onClick={() => copy(snippets.curl, 'Copied cURL.')}>Copy cURL</button>
                  <button type="button" onClick={() => copy(snippets.fetch, 'Copied fetch().')}>Copy fetch</button>
                </div>
              </div>
              {active.summary && <div className="oae-meta">{active.summary}</div>}
              <pre className="oae-pre">{snippets.curl}</pre>
            </div>
          )}
        </>
      )}
      {notice && <div className="oae-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="oae-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="oae-modal"><OpenApiPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="oae-tbtn" title="OpenAPI / Swagger Explorer" aria-label="OpenAPI Explorer" onClick={onOpen}>
      <ApiIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __OAE_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'openapi-explorer: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'OpenAPI',
      guide: [{ id: 'openapi-explorer', order: 43, title: () => 'OpenAPI Explorer', description: () => 'Offline OpenAPI 3.x / Swagger 2.0 endpoint browser & cURL/fetch generator', icon: ApiIcon }],
    });
  }, 'openapi-explorer: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <OpenApiPanel />,
  )), 'openapi-explorer: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'openapi-explorer-modal', order: 65, inject: () => ({ store }) },
    ModalHost,
  )), 'openapi-explorer: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'openapi-explorer-trigger', order: 58, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'openapi-explorer: trigger');
}

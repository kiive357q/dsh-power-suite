import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { chunkDocument } from './rag-core.mjs';

const PLUGIN_ID = 'dsh-rag-chunking-lab';
const TAB_KIND = 'rag-chunking-lab';
export const inject = ['slots'];

const SAMPLE_DOC = `# Vector Retrieval Architecture
Hybrid search combines dense semantic embeddings with sparse BM25 lexical matching. Reciprocal Rank Fusion merges both candidate lists cleanly.

## Chunking Guidelines
Keep semantic sections intact under heading boundaries. Use 10-15% overlap so boundary sentences retain context across adjacent vector chunks.`;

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

function ScissorsIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="5" rx="1" />
      <rect x="3" y="12" width="12" height="5" rx="1" />
      <line x1="3" y1="20" x2="21" y2="20" strokeDasharray="3 3" />
    </svg>
  );
}

function RagChunkPanel({ onClose }) {
  const [doc, setDoc] = useState(SAMPLE_DOC);
  const [strategy, setStrategy] = useState('markdown');
  const [chunkSize, setChunkSize] = useState(180);
  const [overlap, setOverlap] = useState(30);
  const [notice, setNotice] = useState('');

  const res = useMemo(() => chunkDocument(doc, { strategy, chunkSize, overlap }), [doc, strategy, chunkSize, overlap]);

  const copyJsonl = async () => {
    try {
      const jl = res.chunks.map((c) => JSON.stringify(c)).join('\n');
      await navigator.clipboard.writeText(jl);
      setNotice(`Copied ${res.chunkCount} chunks as JSONL.`);
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="rag-panel">
      <div className="rag-head">
        <strong>RAG Chunking Lab</strong>
        <div className="rag-row">
          <button type="button" className="rag-primary" onClick={copyJsonl}>Copy JSONL</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="rag-row">
        <select value={strategy} onChange={(e) => setStrategy(e.target.value)}>
          <option value="markdown">Markdown Headings + Sentence</option>
          <option value="sentence">Sentence Window</option>
          <option value="fixed">Fixed Character Window</option>
        </select>
        <input type="number" value={chunkSize} onChange={(e) => setChunkSize(Number(e.target.value))} placeholder="Chunk size" />
        <input type="number" value={overlap} onChange={(e) => setOverlap(Number(e.target.value))} placeholder="Overlap" />
      </div>

      <textarea rows={5} value={doc} onChange={(e) => setDoc(e.target.value)} spellCheck={false} />

      <div className="rag-meta">
        <span>Chunks: <b>{res.chunkCount}</b></span>
        <span>Avg: <b>{res.avgChars}c</b></span>
        <span>~Tokens: <b>{res.approxTotalTokens}</b></span>
        <span>Overlap Inflation: <b>{res.inflationPct}%</b></span>
      </div>

      <div className="rag-list">
        {res.chunks.slice(0, 20).map((c) => (
          <div key={c.id} className="rag-item">
            <div className="rag-top"><code>{c.id}</code> <span>{c.chars} chars · ~{c.approxTokens} tok</span></div>
            <div>{c.text}</div>
          </div>
        ))}
      </div>
      {notice && <div className="rag-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="rag-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="rag-modal"><RagChunkPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="rag-tbtn" title="Offline RAG Document Chunking & Overlap Simulator" aria-label="RAG Chunking" onClick={onOpen}>
      <ScissorsIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __RAG_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'rag-chunking-lab: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'RAG Chunks',
      guide: [{ id: 'rag-chunking-lab', order: 84, title: () => 'RAG Chunking Lab', description: () => 'Markdown/sentence/fixed RAG splitter, overlap inflation & JSONL exporter', icon: ScissorsIcon }],
    });
  }, 'rag-chunking-lab: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <RagChunkPanel />,
  )), 'rag-chunking-lab: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'rag-chunking-lab-modal', order: 106, inject: () => ({ store }) },
    ModalHost,
  )), 'rag-chunking-lab: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'rag-chunking-lab-trigger', order: 17, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'rag-chunking-lab: trigger');
}

import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { formatCitation, lintBibtex, parseBibtex } from './bib-core.mjs';

const PLUGIN_ID = 'dsh-bibtex-cite-lab';
const TAB_KIND = 'bibtex-cite-lab';
export const inject = ['slots'];

const SAMPLE_BIB = `@article{vaswani2017attention,
  author = {Vaswani, Ashish and Shazeer, Noam and Parmar, Niki and Uszkoreit, Jakob},
  title = {Attention Is All You Need},
  journal = {Advances in Neural Information Processing Systems},
  year = {2017},
  doi = {10.48550/arXiv.1706.03762}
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

function BookIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
      <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
    </svg>
  );
}

function BibPanel({ onClose }) {
  const [file, setFile] = useState('');
  const [raw, setRaw] = useState(SAMPLE_BIB);
  const [style, setStyle] = useState('apa');
  const [notice, setNotice] = useState('');

  const entries = useMemo(() => parseBibtex(raw), [raw]);
  const lint = useMemo(() => lintBibtex(entries), [entries]);
  const formatted = useMemo(() => entries.map((e, i) => formatCitation(e, style, i + 1)).join('\n\n'), [entries, style]);

  const loadFile = async () => {
    if (!file.trim()) return;
    const r = await fetch(`/bib-lab-api/read?file=${encodeURIComponent(file.trim())}`).then((x) => x.json());
    if (r.ok) {
      setRaw(r.raw);
      setNotice(`Loaded ${r.entries.length} BibTeX entry(s).`);
    } else {
      setNotice(r.error || 'Read failed');
    }
  };

  const copyAll = async () => {
    try {
      await navigator.clipboard.writeText(formatted);
      setNotice(`Copied ${entries.length} ${style.toUpperCase()} citation(s).`);
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="bib-panel">
      <div className="bib-head">
        <strong>BibTeX & Cite Lab</strong>
        <div className="bib-row">
          <select value={style} onChange={(e) => setStyle(e.target.value)}>
            <option value="apa">APA</option>
            <option value="ieee">IEEE</option>
            <option value="gbt">GB/T 7714</option>
          </select>
          <button type="button" className="bib-primary" onClick={copyAll}>Copy</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="bib-row" style={{ marginBottom: 6 }}>
        <input className="bib-input" value={file} onChange={(e) => setFile(e.target.value)} placeholder="Optional local .bib file path..." />
        <button type="button" onClick={loadFile}>Load</button>
      </div>

      <textarea rows={6} value={raw} onChange={(e) => setRaw(e.target.value)} placeholder="Paste @article{...} BibTeX entries..." />

      <div className="bib-meta">
        Entries: <b>{lint.count}</b> · Duplicates: <b>{lint.duplicateKeys.length}</b> · Warnings: <b>{lint.warnings.length}</b>
      </div>
      {lint.warnings.length > 0 && (
        <div className="bib-warn">
          {lint.warnings.slice(0, 4).map((w, i) => <div key={i}>⚠ {w}</div>)}
        </div>
      )}
      <pre className="bib-out">{formatted || 'No valid BibTeX entries parsed.'}</pre>
      {notice && <div className="bib-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="bib-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="bib-modal"><BibPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="bib-tbtn" title="BibTeX & Citation Lab" aria-label="BibTeX Lab" onClick={onOpen}>
      <BookIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __BIB_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'bibtex-cite-lab: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'BibTeX',
      guide: [{ id: 'bibtex-cite-lab', order: 36, title: () => 'BibTeX & Cite Lab', description: () => 'Offline BibTeX linter & APA/IEEE/GB-T 7714 citation formatter', icon: BookIcon }],
    });
  }, 'bibtex-cite-lab: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <BibPanel />,
  )), 'bibtex-cite-lab: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'bibtex-cite-lab-modal', order: 58, inject: () => ({ store }) },
    ModalHost,
  )), 'bibtex-cite-lab: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'bibtex-cite-lab-trigger', order: 65, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'bibtex-cite-lab: trigger');
}

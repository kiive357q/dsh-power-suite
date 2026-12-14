import React, { useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { DIAGRAM_TEMPLATES, lintMermaid, renderOfflineSvg } from './mermaid-core.mjs';

const PLUGIN_ID = 'dsh-mermaid-studio';
const TAB_KIND = 'mermaid-studio';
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

function DiagramIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="7" height="5" rx="1" />
      <rect x="14" y="16" width="7" height="5" rx="1" />
      <path d="M10 5.5h4a2 2 0 0 1 2 2V16" />
    </svg>
  );
}

function MermaidPanel({ onClose }) {
  const [code, setCode] = useState(DIAGRAM_TEMPLATES[0].code);
  const [notice, setNotice] = useState('');
  const lint = lintMermaid(code);
  const { svg } = renderOfflineSvg(code);

  const copyFence = async () => {
    try {
      await navigator.clipboard.writeText(`\`\`\`mermaid\n${code}\n\`\`\``);
      setNotice('Copied fenced Mermaid Markdown.');
    } catch {}
  };

  const copySvg = async () => {
    try {
      await navigator.clipboard.writeText(svg);
      setNotice('Copied standalone SVG.');
    } catch {}
  };

  return (
    <div className="ms-panel">
      <div className="ms-head">
        <strong>Mermaid Studio (Offline)</strong>
        <div className="ms-row">
          <button type="button" onClick={copyFence}>Copy MD</button>
          <button type="button" onClick={copySvg}>Copy SVG</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="ms-chips">
        {DIAGRAM_TEMPLATES.map((t) => (
          <button type="button" key={t.id} onClick={() => setCode(t.code)}>{t.name}</button>
        ))}
      </div>

      <textarea className="ms-editor" rows={7} value={code} onChange={(e) => setCode(e.target.value)} />

      <div className={`ms-status ${lint.ok ? 'ok' : 'bad'}`}>
        {lint.ok ? `VALID (${lint.diagramType})` : `${lint.errors.length} error(s)`}
        {lint.warnings.length ? ` · ${lint.warnings.length} warning(s)` : ''}
      </div>
      {[...lint.errors, ...lint.warnings].map((m, i) => (
        <div key={i} className="ms-msg">L{m.line}: {m.message}</div>
      ))}

      <div className="ms-preview" dangerouslySetInnerHTML={{ __html: svg }} />
      {notice && <div className="ms-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="ms-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="ms-modal"><MermaidPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="ms-tbtn" title="Mermaid Diagram Studio" aria-label="Mermaid Studio" onClick={onOpen}>
      <DiagramIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __MS_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'mermaid-studio: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Diagrams',
      guide: [{ id: 'mermaid-studio', order: 24, title: () => 'Mermaid Studio', description: () => 'Offline Mermaid syntax linter, templates & pure-SVG preview', icon: DiagramIcon }],
    });
  }, 'mermaid-studio: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <MermaidPanel />,
  )), 'mermaid-studio: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'mermaid-studio-modal', order: 46, inject: () => ({ store }) },
    ModalHost,
  )), 'mermaid-studio: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'mermaid-studio-trigger', order: 77, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'mermaid-studio: trigger');
}

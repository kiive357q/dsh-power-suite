import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { sanitizeAndOptimizeSvg, svgToDataUri, svgToReactJsx } from './svg-core.mjs';

const PLUGIN_ID = 'dsh-svg-icon-inspector';
const TAB_KIND = 'svg-icon-inspector';
export const inject = ['slots'];

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <!-- demo icon -->
  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
</svg>`;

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

function VectorIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="12 2 2 7 12 12 22 7 12 2" />
      <polyline points="2 17 12 22 22 17" />
      <polyline points="2 12 12 17 22 12" />
    </svg>
  );
}

function SvgPanel({ onClose }) {
  const [raw, setRaw] = useState(SAMPLE_SVG);
  const [compName, setCompName] = useState('StarIcon');
  const [outMode, setOutMode] = useState('jsx');
  const [notice, setNotice] = useState('');

  const cleaned = useMemo(() => sanitizeAndOptimizeSvg(raw), [raw]);
  const jsx = useMemo(() => svgToReactJsx(raw, compName), [raw, compName]);
  const dataUri = useMemo(() => svgToDataUri(raw), [raw]);

  const activeOutput = outMode === 'jsx' ? jsx : outMode === 'uri' ? dataUri : cleaned.svg;

  const copyOut = async () => {
    try {
      await navigator.clipboard.writeText(activeOutput);
      setNotice(`Copied ${outMode.toUpperCase()} output.`);
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="svi-panel">
      <div className="svi-head">
        <strong>SVG Icon Inspector</strong>
        <div className="svi-row">
          <button type="button" className="svi-primary" onClick={copyOut}>Copy</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="svi-preview-box">
        {cleaned.ok ? (
          <img alt="Sanitized SVG preview" src={dataUri} width={48} height={48} />
        ) : (
          <small>Invalid &lt;svg&gt; markup</small>
        )}
        <div className="svi-meta">
          <div>viewBox: <b>{cleaned.viewBox || 'none'}</b></div>
          <div>Size: <b>{cleaned.origBytes}B → {cleaned.cleanBytes}B</b> ({cleaned.savedPct}% saved)</div>
          {cleaned.warnings.length > 0 && <div className="svi-warn">⚠ {cleaned.warnings.join('; ')}</div>}
        </div>
      </div>

      <textarea rows={5} value={raw} onChange={(e) => setRaw(e.target.value)} placeholder="Paste raw <svg>...</svg> markup..." />

      <div className="svi-row" style={{ marginBottom: 6 }}>
        <button type="button" aria-pressed={outMode === 'jsx'} onClick={() => setOutMode('jsx')}>React JSX</button>
        <button type="button" aria-pressed={outMode === 'svg'} onClick={() => setOutMode('svg')}>Minified SVG</button>
        <button type="button" aria-pressed={outMode === 'uri'} onClick={() => setOutMode('uri')}>Data URI</button>
        {outMode === 'jsx' && (
          <input className="svi-input" value={compName} onChange={(e) => setCompName(e.target.value)} placeholder="IconName" />
        )}
      </div>

      <pre className="svi-out">{activeOutput}</pre>
      {notice && <div className="svi-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="svi-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="svi-modal"><SvgPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="svi-tbtn" title="SVG Icon Inspector & JSX Converter" aria-label="SVG Inspector" onClick={onOpen}>
      <VectorIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __SVI_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'svg-icon-inspector: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'SVG Lab',
      guide: [{ id: 'svg-icon-inspector', order: 37, title: () => 'SVG Icon Inspector', description: () => 'Offline SVG XSS sanitizer, minifier, Data-URI & React JSX converter', icon: VectorIcon }],
    });
  }, 'svg-icon-inspector: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <SvgPanel />,
  )), 'svg-icon-inspector: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'svg-icon-inspector-modal', order: 59, inject: () => ({ store }) },
    ModalHost,
  )), 'svg-icon-inspector: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'svg-icon-inspector-trigger', order: 64, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'svg-icon-inspector: trigger');
}

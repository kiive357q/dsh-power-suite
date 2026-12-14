import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { checkContrast, generateTonalScale } from './color-core.mjs';

const PLUGIN_ID = 'dsh-color-design-studio';
const TAB_KIND = 'color-design-studio';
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

function PaletteIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="13.5" cy="6.5" r="0.5" fill="currentColor" />
      <circle cx="17.5" cy="10.5" r="0.5" fill="currentColor" />
      <circle cx="8.5" cy="7.5" r="0.5" fill="currentColor" />
      <circle cx="6.5" cy="12.5" r="0.5" fill="currentColor" />
      <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.7-.7 1.7-1.6 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16c3.3 0 6-2.7 6-6 0-4.9-4.5-8.6-10-8.6z" />
    </svg>
  );
}

function ColorPanel({ onClose }) {
  const [fg, setFg] = useState('#e6edf8');
  const [bg, setBg] = useState('#0f172a');
  const [brand, setBrand] = useState('#3b82f6');
  const [prefix, setPrefix] = useState('brand');
  const [notice, setNotice] = useState('');

  const contrast = useMemo(() => {
    try { return { ok: true, ...checkContrast(fg, bg) }; } catch (e) { return { ok: false, error: e.message }; }
  }, [fg, bg]);

  const palette = useMemo(() => {
    try { return { ok: true, ...generateTonalScale(brand, prefix || 'brand') }; } catch (e) { return { ok: false, error: e.message }; }
  }, [brand, prefix]);

  const copy = async (txt, msg) => {
    try {
      await navigator.clipboard.writeText(txt);
      setNotice(msg);
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="cds-panel">
      <div className="cds-head">
        <strong>Color & WCAG Studio</strong>
        {onClose && <button type="button" onClick={onClose}>×</button>}
      </div>

      <div className="cds-card">
        <small>WCAG 2.1 CONTRAST CHECKER</small>
        <div className="cds-row" style={{ marginTop: 6 }}>
          <input type="color" value={contrast.ok ? contrast.fg : '#ffffff'} onChange={(e) => setFg(e.target.value)} />
          <input className="cds-input" value={fg} onChange={(e) => setFg(e.target.value)} />
          <input type="color" value={contrast.ok ? contrast.bg : '#000000'} onChange={(e) => setBg(e.target.value)} />
          <input className="cds-input" value={bg} onChange={(e) => setBg(e.target.value)} />
        </div>
        {contrast.ok ? (
          <>
            <div className="cds-sample" style={{ color: contrast.fg, background: contrast.bg }}>
              <strong>Sample Heading Aa</strong>
              <span>Ratio {contrast.ratio}:1</span>
            </div>
            <div className="cds-badges">
              <span className={contrast.aaNormal ? 'ok' : 'bad'}>AA Normal {contrast.aaNormal ? 'PASS' : 'FAIL'}</span>
              <span className={contrast.aaLarge ? 'ok' : 'bad'}>AA Large {contrast.aaLarge ? 'PASS' : 'FAIL'}</span>
              <span className={contrast.aaaNormal ? 'ok' : 'bad'}>AAA {contrast.aaaNormal ? 'PASS' : 'FAIL'}</span>
            </div>
          </>
        ) : <div className="cds-err">{contrast.error}</div>}
      </div>

      <div className="cds-card">
        <div className="cds-head" style={{ marginBottom: 6 }}>
          <small>11-STEP TONAL PALETTE</small>
          {palette.ok && <button type="button" className="cds-primary" onClick={() => copy(palette.cssVars, 'Copied CSS Variables.')}>Copy CSS</button>}
        </div>
        <div className="cds-row" style={{ marginBottom: 8 }}>
          <input type="color" value={palette.ok ? palette.base : '#3b82f6'} onChange={(e) => setBrand(e.target.value)} />
          <input className="cds-input" value={brand} onChange={(e) => setBrand(e.target.value)} />
          <input className="cds-input" value={prefix} onChange={(e) => setPrefix(e.target.value)} placeholder="prefix" />
        </div>
        {palette.ok && (
          <div className="cds-swatches">
            {palette.scale.map((s) => (
              <button
                type="button"
                key={s.step}
                className="cds-swatch"
                style={{ background: s.hex, color: s.step <= 400 ? '#0f172a' : '#f8fafc' }}
                onClick={() => copy(s.hex, `Copied ${s.hex}`)}
              >
                <span>{s.step}</span>
                <small>{s.hex}</small>
              </button>
            ))}
          </div>
        )}
      </div>
      {notice && <div className="cds-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="cds-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="cds-modal"><ColorPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="cds-tbtn" title="Color & WCAG Contrast Studio" aria-label="Color Studio" onClick={onOpen}>
      <PaletteIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __CDS_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'color-design-studio: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Colors',
      guide: [{ id: 'color-design-studio', order: 32, title: () => 'Color & WCAG Studio', description: () => 'WCAG 2.1 AA/AAA contrast checker & 11-step CSS palette generator', icon: PaletteIcon }],
    });
  }, 'color-design-studio: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <ColorPanel />,
  )), 'color-design-studio: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'color-design-studio-modal', order: 54, inject: () => ({ store }) },
    ModalHost,
  )), 'color-design-studio: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'color-design-studio-trigger', order: 69, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'color-design-studio: trigger');
}

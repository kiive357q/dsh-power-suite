import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { auditIcuPluralMessage, formatLocaleMatrix } from './cldr-core.mjs';

const PLUGIN_ID = 'dsh-i18n-plural-cldr';
const TAB_KIND = 'i18n-plural-cldr';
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

function GlobePluralIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3a14.5 14.5 0 0 1 0 18 14.5 14.5 0 0 1 0-18" />
    </svg>
  );
}

function CldrWorkbenchPanel({ onClose }) {
  const [num, setNum] = useState('128500.5');
  const [currency, setCurrency] = useState('CNY');
  const [auditLocale, setAuditLocale] = useState('ru-RU');
  const [icu, setIcu] = useState('{count, plural, one {# file} other {# files}}');

  const matrix = useMemo(() => {
    try {
      return { ok: true, data: formatLocaleMatrix({ number: num, currency }) };
    } catch (e) {
      return { ok: false, error: String(e?.message ?? e) };
    }
  }, [num, currency]);

  const audit = useMemo(() => auditIcuPluralMessage(auditLocale, icu), [auditLocale, icu]);

  return (
    <div className="cld-panel">
      <div className="cld-head">
        <strong>CLDR PluralRules &amp; Intl Lab</strong>
        {onClose && <button type="button" onClick={onClose}>×</button>}
      </div>

      <div className="cld-row">
        <input type="text" value={num} onChange={(e) => setNum(e.target.value)} placeholder="Number" />
        <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
          <option value="CNY">CNY (¥)</option>
          <option value="USD">USD ($)</option>
          <option value="EUR">EUR (€)</option>
          <option value="JPY">JPY (¥)</option>
        </select>
      </div>

      {matrix.ok && (
        <div className="cld-table">
          {matrix.data.rows.map((r) => (
            <div key={r.locale} className="cld-tr">
              <b>{r.locale}</b>
              <span>{r.currency}</span>
              <span>{r.compact}</span>
              <span className="cld-badge">{r.cardinalCategory} ({r.allCardinalCategories.length})</span>
            </div>
          ))}
        </div>
      )}

      <div className="cld-row">
        <select value={auditLocale} onChange={(e) => setAuditLocale(e.target.value)}>
          <option value="ru-RU">ru-RU (4 plural forms)</option>
          <option value="ar-SA">ar-SA (6 plural forms)</option>
          <option value="pl-PL">pl-PL (4 plural forms)</option>
          <option value="en-US">en-US (2 plural forms)</option>
          <option value="zh-CN">zh-CN (1 plural form)</option>
        </select>
        <input type="text" value={icu} onChange={(e) => setIcu(e.target.value)} style={{ flex: 1 }} />
      </div>
      <div>
        ICU Status: <b>{audit.valid ? 'COMPLETE' : `MISSING: [${audit.missingCategories.join(', ')}]`}</b>
        <div style={{ marginTop: 4 }}><code>{audit.suggestedSkeleton}</code></div>
      </div>
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="cld-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="cld-modal"><CldrWorkbenchPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="cld-tbtn" title="CLDR PluralRules & Intl Lab" aria-label="CLDR Intl Lab" onClick={onOpen}>
      <GlobePluralIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __CLDR_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'i18n-plural-cldr: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'CLDR / Intl',
      guide: [{ id: 'i18n-plural-cldr', order: 94, title: () => 'CLDR Plural & Intl Lab', description: () => 'Multi-locale Intl formatter & ICU plural completeness auditor', icon: GlobePluralIcon }],
    });
  }, 'i18n-plural-cldr: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <CldrWorkbenchPanel />,
  )), 'i18n-plural-cldr: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'i18n-plural-cldr-modal', order: 116, inject: () => ({ store }) },
    ModalHost,
  )), 'i18n-plural-cldr: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'i18n-plural-cldr-trigger', order: 7, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'i18n-plural-cldr: trigger');
}

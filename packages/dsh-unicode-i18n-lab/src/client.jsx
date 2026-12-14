import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { diffI18n, inspectUnicode, stripSuspiciousUnicode } from './unicode-core.mjs';

const PLUGIN_ID = 'dsh-unicode-i18n-lab';
const TAB_KIND = 'unicode-i18n-lab';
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

function GlobeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M3.6 9h16.8M3.6 15h16.8M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18" />
    </svg>
  );
}

function UnicodeI18nPanel({ onClose }) {
  const [tab, setTab] = useState('unicode');
  const [text, setText] = useState('Hello\u200B世界 🚀 p\u0430ypal');
  const [baseJson, setBaseJson] = useState('{\n  "nav": { "home": "Home", "settings": "Settings" },\n  "greet": "Hello, {name}!"\n}');
  const [targetJson, setTargetJson] = useState('{\n  "nav": { "home": "首页", "legacy": "旧入口" },\n  "greet": "你好，{user}！"\n}');
  const [notice, setNotice] = useState('');

  const uni = useMemo(() => inspectUnicode(text), [text]);
  const i18n = useMemo(() => {
    try {
      return { ok: true, diff: diffI18n(JSON.parse(baseJson), JSON.parse(targetJson)) };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }, [baseJson, targetJson]);

  const handleStrip = () => {
    const { clean, removed } = stripSuspiciousUnicode(text);
    setText(clean);
    setNotice(`Stripped ${removed} hidden/BiDi/tag codepoint(s).`);
  };

  const copyMissing = async () => {
    if (!i18n.ok) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(i18n.diff.missingStub, null, 2));
      setNotice(`Copied ${i18n.diff.missing.length} missing key stub(s).`);
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="uni-panel">
      <div className="uni-head">
        <strong>Unicode &amp; i18n Lab</strong>
        <div className="uni-row">
          <button type="button" className={tab === 'unicode' ? 'uni-active' : ''} onClick={() => setTab('unicode')}>Unicode</button>
          <button type="button" className={tab === 'i18n' ? 'uni-active' : ''} onClick={() => setTab('i18n')}>i18n Diff</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      {tab === 'unicode' ? (
        <>
          <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
          <div className="uni-stats">
            <span>{uni.codepointCount} cp</span>
            <span>{uni.utf8ByteLength} UTF-8 B</span>
            <span className={uni.hasAnomalies ? 'uni-warn' : 'uni-ok'}>
              {uni.hasAnomalies ? `${uni.suspiciousCount} anomaly(s)` : 'Clean'}
            </span>
            <button type="button" onClick={handleStrip}>Strip Hidden</button>
          </div>
          <div className="uni-list">
            {uni.codepoints.slice(0, 120).map((c) => (
              <div key={c.index} className={`uni-item ${c.warning ? 'is-warn' : ''}`}>
                <code>{c.hex}</code>
                <span className="uni-ch">{c.char || '∅'}</span>
                <span className="uni-cat">{c.category}</span>
                <span className="uni-bytes">{c.utf8Bytes}B</span>
                {c.warning && <span className="uni-wmsg">{c.warning}</span>}
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="uni-grid2">
            <textarea rows={6} value={baseJson} onChange={(e) => setBaseJson(e.target.value)} spellCheck={false} />
            <textarea rows={6} value={targetJson} onChange={(e) => setTargetJson(e.target.value)} spellCheck={false} />
          </div>
          {!i18n.ok ? (
            <div className="uni-err">JSON error: {i18n.error}</div>
          ) : (
            <div className="uni-diff">
              <div className="uni-stats">
                <strong>Coverage: {i18n.diff.coveragePct}%</strong>
                <span>Missing: {i18n.diff.missing.length}</span>
                <span>Extra: {i18n.diff.extra.length}</span>
                <span>Placeholders: {i18n.diff.placeholderMismatches.length}</span>
                <button type="button" onClick={copyMissing}>Copy Missing Stub</button>
              </div>
              {i18n.diff.missing.length > 0 && <div className="uni-box"><b>Missing:</b> {i18n.diff.missing.join(', ')}</div>}
              {i18n.diff.extra.length > 0 && <div className="uni-box"><b>Extra:</b> {i18n.diff.extra.join(', ')}</div>}
              {i18n.diff.empty.length > 0 && <div className="uni-box"><b>Empty:</b> {i18n.diff.empty.join(', ')}</div>}
              {i18n.diff.placeholderMismatches.length > 0 && (
                <div className="uni-box is-warn">
                  <b>Placeholder Mismatch:</b>{' '}
                  {i18n.diff.placeholderMismatches.map((m) => `${m.key} (${m.base.join(',')} vs ${m.target.join(',')})`).join('; ')}
                </div>
              )}
            </div>
          )}
        </>
      )}
      {notice && <div className="uni-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="uni-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="uni-modal"><UnicodeI18nPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="uni-tbtn" title="Unicode Inspector & i18n Locale Diff" aria-label="Unicode i18n" onClick={onOpen}>
      <GlobeIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __UNI_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'unicode-i18n-lab: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Unicode / i18n',
      guide: [{ id: 'unicode-i18n-lab', order: 47, title: () => 'Unicode & i18n Lab', description: () => 'Codepoint/Trojan-Source inspector & i18n JSON locale key comparator', icon: GlobeIcon }],
    });
  }, 'unicode-i18n-lab: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <UnicodeI18nPanel />,
  )), 'unicode-i18n-lab: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'unicode-i18n-lab-modal', order: 69, inject: () => ({ store }) },
    ModalHost,
  )), 'unicode-i18n-lab: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'unicode-i18n-lab-trigger', order: 54, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'unicode-i18n-lab: trigger');
}

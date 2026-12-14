import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { composeGitignore, GITIGNORE_PRESETS, testGitignorePath } from './gi-core.mjs';

const PLUGIN_ID = 'dsh-gitignore-studio';
const TAB_KIND = 'gitignore-studio';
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

function ShieldOffIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="M9 12l2 2 4-4" />
    </svg>
  );
}

function GitignorePanel({ onClose }) {
  const [selected, setSelected] = useState(['node', 'python', 'ide', 'macos', 'windows']);
  const [customRules, setCustomRules] = useState('');
  const [testPath, setTestPath] = useState('.vscode/extensions.json');
  const [notice, setNotice] = useState('');

  const rules = useMemo(() => {
    const base = composeGitignore(selected);
    return customRules.trim() ? `${base}\n# === custom ===\n${customRules.trim()}\n` : base;
  }, [selected, customRules]);

  const match = useMemo(() => testGitignorePath(rules, testPath), [rules, testPath]);

  const togglePreset = (key) => {
    setSelected((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const copyRules = async () => {
    try {
      await navigator.clipboard.writeText(rules);
      setNotice(`Copied .gitignore (${selected.length} preset(s)).`);
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="gi-panel">
      <div className="gi-head">
        <strong>.gitignore Studio</strong>
        <div className="gi-row">
          <button type="button" className="gi-primary" onClick={copyRules}>Copy .gitignore</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="gi-chips">
        {Object.keys(GITIGNORE_PRESETS).map((k) => (
          <button key={k} type="button" className={selected.includes(k) ? 'gi-primary' : ''} onClick={() => togglePreset(k)}>
            {k}
          </button>
        ))}
      </div>

      <div className="gi-test">
        <input
          type="text"
          value={testPath}
          onChange={(e) => setTestPath(e.target.value)}
          placeholder="Test relative path (e.g. dist/bundle.js or .vscode/extensions.json)"
          spellCheck={false}
        />
        <span className={match.ignored ? 'gi-ignored' : 'gi-tracked'}>
          {match.ignored ? 'IGNORED' : 'TRACKED'}
          {match.matchedRule ? ` · L${match.matchedLine}: ${match.matchedRule}` : ' · no rule matched'}
        </span>
      </div>

      <textarea
        rows={2}
        value={customRules}
        onChange={(e) => setCustomRules(e.target.value)}
        placeholder="Optional custom rules (e.g. *.local or !important.log)"
        spellCheck={false}
      />

      <pre className="gi-pre">{rules}</pre>
      {notice && <div className="gi-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="gi-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="gi-modal"><GitignorePanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="gi-tbtn" title=".gitignore Composer & Pattern Matcher" aria-label="gitignore Studio" onClick={onOpen}>
      <ShieldOffIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __GI_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'gitignore-studio: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => '.gitignore',
      guide: [{ id: 'gitignore-studio', order: 52, title: () => '.gitignore Studio', description: () => 'Multi-stack .gitignore composer & negation/globstar rule tester', icon: ShieldOffIcon }],
    });
  }, 'gitignore-studio: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <GitignorePanel />,
  )), 'gitignore-studio: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'gitignore-studio-modal', order: 74, inject: () => ({ store }) },
    ModalHost,
  )), 'gitignore-studio: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'gitignore-studio-trigger', order: 49, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'gitignore-studio: trigger');
}

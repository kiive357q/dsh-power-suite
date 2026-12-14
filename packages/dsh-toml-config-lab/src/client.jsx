import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { jsonToToml, parseToml } from './toml-core.mjs';

const PLUGIN_ID = 'dsh-toml-config-lab';
const TAB_KIND = 'toml-config-lab';
export const inject = ['slots'];

const SAMPLE_TOML = `[project]
name = "win-ai-gateway"
version = "0.2.0"
requires-python = ">=3.10"
dependencies = [
  "fastapi>=0.115.0",
  "uvicorn>=0.30.0"
]

[tool.pytest.ini_options]
testpaths = ["tests"]`;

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

function ConfigIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="4" y1="21" x2="4" y2="14" />
      <line x1="4" y1="10" x2="4" y2="3" />
      <line x1="12" y1="21" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12" y2="3" />
      <line x1="20" y1="21" x2="20" y2="16" />
      <line x1="20" y1="12" x2="20" y2="3" />
      <line x1="1" y1="14" x2="7" y2="14" />
      <line x1="9" y1="8" x2="15" y2="8" />
      <line x1="17" y1="16" x2="23" y2="16" />
    </svg>
  );
}

function TomlPanel({ onClose }) {
  const [dir, setDir] = useState('toml2json');
  const [input, setInput] = useState(SAMPLE_TOML);
  const [notice, setNotice] = useState('');

  const result = useMemo(() => {
    try {
      if (dir === 'toml2json') {
        return { ok: true, out: JSON.stringify(parseToml(input), null, 2) };
      }
      return { ok: true, out: jsonToToml(JSON.parse(input)) };
    } catch (e) {
      return { ok: false, out: `Error: ${e.message}` };
    }
  }, [dir, input]);

  const copyOut = async () => {
    if (!result.ok) return;
    try {
      await navigator.clipboard.writeText(result.out);
      setNotice('Copied converted output.');
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="tcl-panel">
      <div className="tcl-head">
        <strong>TOML / INI Config Lab</strong>
        <div className="tcl-row">
          <button type="button" className="tcl-primary" onClick={copyOut}>Copy</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="tcl-tabs">
        <button type="button" aria-pressed={dir === 'toml2json'} onClick={() => setDir('toml2json')}>TOML / INI → JSON</button>
        <button type="button" aria-pressed={dir === 'json2toml'} onClick={() => setDir('json2toml')}>JSON → TOML</button>
      </div>

      <textarea rows={7} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} />
      <pre className={`tcl-out ${result.ok ? '' : 'bad'}`}>{result.out}</pre>
      {notice && <div className="tcl-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="tcl-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="tcl-modal"><TomlPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="tcl-tbtn" title="TOML / INI Config Lab" aria-label="TOML Config Lab" onClick={onOpen}>
      <ConfigIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __TCL_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'toml-config-lab: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'TOML Lab',
      guide: [{ id: 'toml-config-lab', order: 39, title: () => 'TOML / INI Config Lab', description: () => 'Bidirectional TOML/INI <-> JSON converter for pyproject.toml & Cargo.toml', icon: ConfigIcon }],
    });
  }, 'toml-config-lab: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <TomlPanel />,
  )), 'toml-config-lab: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'toml-config-lab-modal', order: 61, inject: () => ({ store }) },
    ModalHost,
  )), 'toml-config-lab: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'toml-config-lab-trigger', order: 62, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'toml-config-lab: trigger');
}

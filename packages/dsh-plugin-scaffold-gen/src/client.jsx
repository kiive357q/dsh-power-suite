import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { generateDshPluginScaffold, lintDshPluginManifest } from './scaffold-core.mjs';

const PLUGIN_ID = 'dsh-plugin-scaffold-gen';
const TAB_KIND = 'plugin-scaffold-gen';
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

function PuzzleScaffoldIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 2l3 3h4v4l3 3-3 3v4h-4l-3 3-3-3H5v-4l-3-3 3-3V5h4z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function ScaffoldStudioPanel({ onClose }) {
  const [slug, setSlug] = useState('my-widget');
  const [cmd, setCmd] = useState('my-widget');
  const [activeFile, setActiveFile] = useState('package.json');

  const scaffold = useMemo(() => {
    try {
      return { ok: true, data: generateDshPluginScaffold({ slug, command: cmd }) };
    } catch (e) {
      return { ok: false, error: String(e?.message ?? e) };
    }
  }, [slug, cmd]);

  const lint = useMemo(() => (
    scaffold.ok ? lintDshPluginManifest(scaffold.data.files['package.json']) : null
  ), [scaffold]);

  return (
    <div className="scaf-panel">
      <div className="scaf-head">
        <strong>DSH Plugin Scaffold Generator</strong>
        {onClose && <button type="button" onClick={onClose}>×</button>}
      </div>

      <div className="scaf-row">
        <input type="text" value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="Plugin slug (e.g. my-widget)" />
        <input type="text" value={cmd} onChange={(e) => setCmd(e.target.value)} placeholder="Slash command" />
      </div>

      {scaffold.ok && (
        <>
          <div className="scaf-row">
            {Object.keys(scaffold.data.files).map((fname) => (
              <button
                key={fname}
                type="button"
                onClick={() => setActiveFile(fname)}
                style={{ fontWeight: activeFile === fname ? 700 : 400 }}
              >
                {fname}
              </button>
            ))}
          </div>
          <div>
            Package: <code>{scaffold.data.pkgName}</code> · Route: <code>{scaffold.data.apiPrefix}</code> · Manifest Check: <b>{lint?.valid ? 'PASS' : 'WARN'}</b>
          </div>
          <pre className="scaf-pre">{scaffold.data.files[activeFile]}</pre>
        </>
      )}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="scaf-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="scaf-modal"><ScaffoldStudioPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="scaf-tbtn" title="DSH Plugin Scaffold Generator" aria-label="DSH Plugin Scaffold" onClick={onOpen}>
      <PuzzleScaffoldIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __SCAFFOLD_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'plugin-scaffold-gen: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'DSH Scaffold',
      guide: [{ id: 'plugin-scaffold-gen', order: 95, title: () => 'DSH Plugin Scaffold Studio', description: () => 'Generate Cordis + React __ModuleLoader__ DSH 0.2.2-rc.5+ plugin blueprints', icon: PuzzleScaffoldIcon }],
    });
  }, 'plugin-scaffold-gen: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <ScaffoldStudioPanel />,
  )), 'plugin-scaffold-gen: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'plugin-scaffold-gen-modal', order: 117, inject: () => ({ store }) },
    ModalHost,
  )), 'plugin-scaffold-gen: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'plugin-scaffold-gen-trigger', order: 6, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'plugin-scaffold-gen: trigger');
}

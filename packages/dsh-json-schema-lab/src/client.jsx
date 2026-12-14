import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import {
  formatJson,
  jsonToJsonSchema,
  jsonToTypeScript,
  jsonToYaml,
  minifyJson,
  queryJsonPath,
} from './json-core.mjs';

const PLUGIN_ID = 'dsh-json-schema-lab';
const TAB_KIND = 'json-schema-lab';
export const inject = ['slots'];

const SAMPLE_JSON = JSON.stringify({
  service: 'win-ai-gateway',
  version: '0.2.0',
  tiers: [
    { name: 'L0', device: 'NPU', active: true },
    { name: 'L1', device: 'GPU', active: false, ttlSeconds: 180 },
  ],
}, null, 2);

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

function BracesIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5c0 1.1.9 2 2 2h1" />
      <path d="M16 21h1a2 2 0 0 0 2-2v-5c0-1.1.9-2 2-2a2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1" />
    </svg>
  );
}

function JsonLabPanel({ onClose }) {
  const [input, setInput] = useState(SAMPLE_JSON);
  const [mode, setMode] = useState('ts');
  const [rootName, setRootName] = useState('GatewayStatus');
  const [pathExpr, setPathExpr] = useState('$.tiers[*].device');
  const [notice, setNotice] = useState('');

  const result = useMemo(() => {
    try {
      const parsed = JSON.parse(input);
      if (mode === 'format') return { ok: true, out: formatJson(parsed, { sortKeys: false }) };
      if (mode === 'sort') return { ok: true, out: formatJson(parsed, { sortKeys: true }) };
      if (mode === 'minify') return { ok: true, out: minifyJson(parsed) };
      if (mode === 'ts') return { ok: true, out: jsonToTypeScript(parsed, rootName || 'Root') };
      if (mode === 'schema') return { ok: true, out: JSON.stringify(jsonToJsonSchema(parsed, rootName || 'Root'), null, 2) };
      if (mode === 'yaml') return { ok: true, out: jsonToYaml(parsed) };
      if (mode === 'query') {
        const matches = queryJsonPath(parsed, pathExpr);
        return { ok: true, out: `// ${matches.length} match(es)\n${JSON.stringify(matches, null, 2)}` };
      }
      return { ok: true, out: '' };
    } catch (err) {
      return { ok: false, out: `Error: ${err.message}` };
    }
  }, [input, mode, rootName, pathExpr]);

  const copyOut = async () => {
    if (!result.ok) return;
    try {
      await navigator.clipboard.writeText(result.out);
      setNotice(`Copied ${mode.toUpperCase()} output.`);
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="jsl-panel">
      <div className="jsl-head">
        <strong>JSON & Schema Lab</strong>
        <div className="jsl-row">
          <button type="button" onClick={copyOut} className="jsl-primary">Copy Output</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="jsl-modes">
        {[
          ['ts', 'TypeScript'],
          ['schema', 'JSON Schema'],
          ['yaml', 'YAML'],
          ['query', 'JSONPath'],
          ['format', 'Format'],
          ['sort', 'Sort Keys'],
          ['minify', 'Minify'],
        ].map(([k, label]) => (
          <button key={k} type="button" aria-pressed={mode === k} onClick={() => setMode(k)}>{label}</button>
        ))}
      </div>

      {(mode === 'ts' || mode === 'schema') && (
        <div className="jsl-row" style={{ marginBottom: 6 }}>
          <small>Root type:</small>
          <input className="jsl-input" value={rootName} onChange={(e) => setRootName(e.target.value)} />
        </div>
      )}
      {mode === 'query' && (
        <div className="jsl-row" style={{ marginBottom: 6 }}>
          <small>JSONPath:</small>
          <input className="jsl-input" value={pathExpr} onChange={(e) => setPathExpr(e.target.value)} placeholder="$.items[*].id or $..name" />
        </div>
      )}

      <textarea rows={6} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Paste JSON here..." />
      <pre className={`jsl-out ${result.ok ? '' : 'bad'}`}>{result.out}</pre>
      {notice && <div className="jsl-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="jsl-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="jsl-modal"><JsonLabPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="jsl-tbtn" title="JSON & Schema Lab" aria-label="JSON & Schema Lab" onClick={onOpen}>
      <BracesIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __JSL_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'json-schema-lab: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'JSON Lab',
      guide: [{ id: 'json-schema-lab', order: 25, title: () => 'JSON & Schema Lab', description: () => 'JSONPath, TypeScript interface & JSON Schema generator + YAML converter', icon: BracesIcon }],
    });
  }, 'json-schema-lab: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <JsonLabPanel />,
  )), 'json-schema-lab: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'json-schema-lab-modal', order: 47, inject: () => ({ store }) },
    ModalHost,
  )), 'json-schema-lab: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'json-schema-lab-trigger', order: 76, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'json-schema-lab: trigger');
}

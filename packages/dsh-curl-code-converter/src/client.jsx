import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { generateClientCode, parseCurlCommand } from './curl-core.mjs';

const PLUGIN_ID = 'dsh-curl-code-converter';
const TAB_KIND = 'curl-code-converter';
export const inject = ['slots'];

const SAMPLE_CURL = `curl -X POST https://api.example.com/v1/chat/completions \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer $API_KEY" \\
  -d '{"model":"deepseek-chat","messages":[{"role":"user","content":"ping"}]}'`;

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

function TerminalSwapIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="4 17 10 11 4 5" />
      <line x1="12" y1="19" x2="20" y2="19" />
    </svg>
  );
}

function CurlConverterPanel({ onClose }) {
  const [curl, setCurl] = useState(SAMPLE_CURL);
  const [target, setTarget] = useState('fetch');
  const [notice, setNotice] = useState('');

  const result = useMemo(() => {
    try {
      const parsed = parseCurlCommand(curl);
      return { ok: true, parsed, code: generateClientCode(parsed, target) };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }, [curl, target]);

  const copyCode = async () => {
    if (!result.ok) return;
    try {
      await navigator.clipboard.writeText(result.code);
      setNotice(`Copied ${target} snippet.`);
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="crl-panel">
      <div className="crl-head">
        <strong>cURL → Code Converter</strong>
        <div className="crl-row">
          <button type="button" className="crl-primary" onClick={copyCode}>Copy Code</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <textarea rows={5} value={curl} onChange={(e) => setCurl(e.target.value)} spellCheck={false} />

      <div className="crl-row">
        {[['fetch', 'JS fetch()'], ['python', 'Python httpx'], ['go', 'Go net/http'], ['powershell', 'PowerShell']].map(([id, label]) => (
          <button key={id} type="button" className={target === id ? 'crl-primary' : ''} onClick={() => setTarget(id)}>
            {label}
          </button>
        ))}
      </div>

      {!result.ok ? (
        <div className="crl-err">{result.error}</div>
      ) : (
        <pre className="crl-pre">{result.code}</pre>
      )}
      {notice && <div className="crl-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="crl-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="crl-modal"><CurlConverterPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="crl-tbtn" title="Offline cURL to fetch/Python/Go/PowerShell Converter" aria-label="cURL Converter" onClick={onOpen}>
      <TerminalSwapIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __CURL_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'curl-code-converter: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'cURL → Code',
      guide: [{ id: 'curl-code-converter', order: 60, title: () => 'cURL → Code Converter', description: () => 'Convert cURL commands into JS fetch, Python httpx, Go net/http & PowerShell', icon: TerminalSwapIcon }],
    });
  }, 'curl-code-converter: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <CurlConverterPanel />,
  )), 'curl-code-converter: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'curl-code-converter-modal', order: 82, inject: () => ({ store }) },
    ModalHost,
  )), 'curl-code-converter: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'curl-code-converter-trigger', order: 41, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'curl-code-converter: trigger');
}

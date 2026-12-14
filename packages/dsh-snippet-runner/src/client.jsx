import React, { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

const PLUGIN_ID = 'dsh-snippet-runner';
const TAB_KIND = 'snippet-runner';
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

function PlayIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="5 3 19 12 5 21 5 3" />
    </svg>
  );
}

function RunnerPanel({ onClose }) {
  const [snippets, setSnippets] = useState([]);
  const [title, setTitle] = useState('');
  const [code, setCode] = useState('const xs = [1, 2, 3, 4, 5];\nconsole.log("sum =", xs.reduce((a, b) => a + b, 0));\nxs.map((x) => x * x)');
  const [output, setOutput] = useState(null);
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    try {
      const r = await fetch('/snippet-runner-api/snippets').then((x) => x.json());
      if (r.ok) setSnippets(r.snippets || []);
    } catch {}
  }, []);

  useEffect(() => { load(); }, [load]);

  const runCode = async () => {
    setRunning(true);
    try {
      const r = await fetch('/snippet-runner-api/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, timeoutMs: 1200 }),
      }).then((x) => x.json());
      setOutput(r);
    } catch (e) {
      setOutput({ ok: false, error: e.message, logs: [], durationMs: 0 });
    } finally {
      setRunning(false);
    }
  };

  const saveSnippet = async () => {
    if (!title.trim() || !code.trim()) {
      setNotice('Enter a snippet title before saving.');
      return;
    }
    const r = await fetch('/snippet-runner-api/snippets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: title.trim(), code }),
    }).then((x) => x.json());
    if (r.ok) {
      setNotice(`Saved "${r.snippet.id}"`);
      setTitle('');
      await load();
    } else {
      setNotice(r.error || 'Save failed');
    }
  };

  const deleteSnippet = async (id) => {
    const r = await fetch(`/snippet-runner-api/snippets?id=${encodeURIComponent(id)}`, { method: 'DELETE' }).then((x) => x.json());
    if (r.ok) {
      setNotice(`Removed "${id}"`);
      await load();
    }
  };

  return (
    <div className="snr-panel">
      <div className="snr-head">
        <strong>JS Snippet Sandbox</strong>
        <div className="snr-row">
          <button type="button" className="snr-primary" disabled={running} onClick={runCode}>{running ? 'Running...' : 'Run (VM)'}</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="snr-chips">
        {snippets.map((s) => (
          <span key={s.id} className="snr-chip">
            <button type="button" onClick={() => { setCode(s.code); setTitle(s.builtin ? '' : s.title); }}>{s.title}</button>
            {!s.builtin && <button type="button" className="snr-x" onClick={() => deleteSnippet(s.id)}>×</button>}
          </span>
        ))}
      </div>

      <textarea rows={7} value={code} onChange={(e) => setCode(e.target.value)} spellCheck={false} />

      <div className="snr-row" style={{ marginBottom: 8 }}>
        <input className="snr-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Save current script as..." />
        <button type="button" onClick={saveSnippet}>Save</button>
      </div>

      {output && (
        <div className={`snr-out ${output.ok ? 'ok' : 'bad'}`}>
          <div className="snr-head" style={{ marginBottom: 4 }}>
            <strong>{output.ok ? 'Result' : 'Error'}</strong>
            <small>{output.durationMs}ms · isolated VM (no fs/process)</small>
          </div>
          {(output.logs || []).map((l, i) => (
            <div key={i} className="snr-log">[{l.level}] {l.text}</div>
          ))}
          <pre>{output.ok ? `=> ${output.result}` : output.error}</pre>
        </div>
      )}
      {notice && <div className="snr-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="snr-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="snr-modal"><RunnerPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="snr-tbtn" title="JS Snippet Sandbox" aria-label="JS Snippet Sandbox" onClick={onOpen}>
      <PlayIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __SNR_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'snippet-runner: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'JS Sandbox',
      guide: [{ id: 'snippet-runner', order: 27, title: () => 'JS Snippet Sandbox', description: () => 'Timeout-enforced Node VM scratchpad & reusable snippet library', icon: PlayIcon }],
    });
  }, 'snippet-runner: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <RunnerPanel />,
  )), 'snippet-runner: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'snippet-runner-modal', order: 49, inject: () => ({ store }) },
    ModalHost,
  )), 'snippet-runner: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'snippet-runner-trigger', order: 74, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'snippet-runner: trigger');
}

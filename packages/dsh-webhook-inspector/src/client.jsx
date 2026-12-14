import React, { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { buildReplayCurl, sanitizeChannel } from './webhook-core.mjs';

const PLUGIN_ID = 'dsh-webhook-inspector';
const TAB_KIND = 'webhook-inspector';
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

function HookIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 16.98h-5.99c-1.1 0-1.95.94-2.48 1.9A4 4 0 0 1 2 17c.01-.7.2-1.4.57-2" />
      <path d="m6 17 3.13-5.78c.53-.97.1-2.18-.5-3.1a4 4 0 1 1 6.89-4.06" />
      <path d="m12 6 3.13 5.73C15.66 12.7 16.9 13 18 13a4 4 0 0 1 0 8" />
    </svg>
  );
}

function WebhookPanel({ onClose }) {
  const [channel, setChannel] = useState('default');
  const [events, setEvents] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [secret, setSecret] = useState('');
  const [sigInput, setSigInput] = useState('');
  const [hmacRes, setHmacRes] = useState(null);
  const [notice, setNotice] = useState('');

  const safeCh = sanitizeChannel(channel);
  const inboxUrl = typeof window !== 'undefined' ? `${window.location.origin}/webhook-inbox/${safeCh}` : `/webhook-inbox/${safeCh}`;

  const load = useCallback(async () => {
    try {
      const r = await fetch(`/webhook-inspector-api/events?channel=${encodeURIComponent(safeCh)}`).then((x) => x.json());
      if (r.ok) {
        setEvents(r.events || []);
        if (!selectedId && r.events?.length) setSelectedId(r.events[0].id);
      }
    } catch {}
  }, [safeCh, selectedId]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 2500);
    return () => clearInterval(timer);
  }, [load]);

  const sendTest = async () => {
    await fetch(`/webhook-inbox/${safeCh}?source=self-test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Demo-Event': 'ping' },
      body: JSON.stringify({ event: 'webhook.ping', channel: safeCh, ts: new Date().toISOString() }),
    });
    setNotice('Sent local test webhook.');
    await load();
  };

  const clearAll = async () => {
    await fetch(`/webhook-inspector-api/events?channel=${encodeURIComponent(safeCh)}`, { method: 'DELETE' });
    setSelectedId('');
    setHmacRes(null);
    setNotice(`Cleared channel "${safeCh}".`);
    await load();
  };

  const active = events.find((e) => e.id === selectedId) || events[0] || null;

  const verifySig = async (e) => {
    e.preventDefault();
    if (!active) return;
    const r = await fetch('/webhook-inspector-api/verify-hmac', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ payload: active.rawBody, secret, signature: sigInput }),
    }).then((x) => x.json());
    setHmacRes(r);
  };

  const copyText = async (txt, msg) => {
    try {
      await navigator.clipboard.writeText(txt);
      setNotice(msg);
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="whi-panel">
      <div className="whi-head">
        <strong>Webhook Inspector</strong>
        <div className="whi-row">
          <button type="button" className="whi-primary" onClick={sendTest}>Send Ping</button>
          <button type="button" onClick={clearAll}>Clear</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="whi-row" style={{ marginBottom: 6 }}>
        <input className="whi-input" value={channel} onChange={(e) => setChannel(e.target.value)} placeholder="channel name" />
        <button type="button" onClick={() => copyText(inboxUrl, 'Copied inbox URL.')}>Copy URL</button>
      </div>
      <code className="whi-url">{inboxUrl}</code>

      <div className="whi-list">
        {!events.length && <p className="whi-muted">Listening for requests on /webhook-inbox/{safeCh}...</p>}
        {events.map((ev) => (
          <button type="button" key={ev.id} className={`whi-item ${active?.id === ev.id ? 'active' : ''}`} onClick={() => { setSelectedId(ev.id); setHmacRes(null); }}>
            <span><b>{ev.method}</b> #{ev.id} · {ev.bytes}B</span>
            <small>{ev.ts.slice(11, 19)}</small>
          </button>
        ))}
      </div>

      {active && (
        <div className="whi-detail">
          <div className="whi-head">
            <small>#{active.id} · {active.method} ({active.bytes}B)</small>
            <button type="button" onClick={() => copyText(buildReplayCurl(active), 'Copied cURL replay command.')}>Copy cURL</button>
          </div>
          <pre className="whi-pre">{active.parsedJson ? JSON.stringify(active.parsedJson, null, 2) : (active.rawBody || '(empty body)')}</pre>
          <details className="whi-details">
            <summary>Headers ({Object.keys(active.headers || {}).length})</summary>
            <pre className="whi-pre">{JSON.stringify(active.headers, null, 2)}</pre>
          </details>
          <form className="whi-hmac" onSubmit={verifySig}>
            <small>HMAC-SHA256 Verifier</small>
            <div className="whi-row">
              <input className="whi-input" value={secret} onChange={(e) => setSecret(e.target.value)} placeholder="Signing secret" />
              <input className="whi-input" value={sigInput} onChange={(e) => setSigInput(e.target.value)} placeholder="sha256=..." />
              <button type="submit">Verify</button>
            </div>
            {hmacRes && (
              <div className={`whi-badge ${hmacRes.valid ? 'ok' : 'bad'}`}>
                {hmacRes.valid ? 'VALID HMAC-SHA256' : `MISMATCH (expected ${hmacRes.expected?.slice(0, 22)}...)`}
              </div>
            )}
          </form>
        </div>
      )}
      {notice && <div className="whi-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="whi-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="whi-modal"><WebhookPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="whi-tbtn" title="Webhook Inspector" aria-label="Webhook Inspector" onClick={onOpen}>
      <HookIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __WHI_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'webhook-inspector: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Webhooks',
      guide: [{ id: 'webhook-inspector', order: 26, title: () => 'Webhook Inspector', description: () => 'Local HTTP webhook inbox, payload viewer, HMAC-SHA256 verifier & cURL replay', icon: HookIcon }],
    });
  }, 'webhook-inspector: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <WebhookPanel />,
  )), 'webhook-inspector: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'webhook-inspector-modal', order: 48, inject: () => ({ store }) },
    ModalHost,
  )), 'webhook-inspector: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'webhook-inspector-trigger', order: 75, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'webhook-inspector: trigger');
}

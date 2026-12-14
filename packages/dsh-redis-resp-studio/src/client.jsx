import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { encodeRedisResp, estimateRedisMemory } from './redis-core.mjs';

const PLUGIN_ID = 'dsh-redis-resp-studio';
const TAB_KIND = 'redis-resp-studio';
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

function CacheDbIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <ellipse cx="12" cy="5" rx="9" ry="3" />
      <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
      <path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3" />
    </svg>
  );
}

function RedisStudioPanel({ onClose }) {
  const [cmd, setCmd] = useState('SET user:1001:profile "{\\"tier\\":\\"pro\\"}"');
  const [type, setType] = useState('string');
  const [count, setCount] = useState(500000);
  const [valBytes, setValBytes] = useState(256);

  const resp = useMemo(() => {
    try { return { ok: true, data: encodeRedisResp(cmd) }; }
    catch (e) { return { ok: false, error: e.message }; }
  }, [cmd]);

  const mem = useMemo(() => estimateRedisMemory({ type, keyCount: count, avgValBytes: valBytes }), [type, count, valBytes]);

  return (
    <div className="rds-panel">
      <div className="rds-head">
        <strong>Redis RESP &amp; Memory Studio</strong>
        {onClose && <button type="button" onClick={onClose}>×</button>}
      </div>

      <input type="text" value={cmd} onChange={(e) => setCmd(e.target.value)} spellCheck={false} />

      {!resp.ok ? (
        <div className="rds-warn">{resp.error}</div>
      ) : (
        <>
          {resp.data.warnings.map((w, i) => <div key={i} className="rds-warn">! {w}</div>)}
          <pre className="rds-pre">{resp.data.escaped}</pre>
        </>
      )}

      <div className="rds-row">
        <select value={type} onChange={(e) => setType(e.target.value)}>
          <option value="string">string</option>
          <option value="hash">hash</option>
          <option value="zset">zset</option>
          <option value="stream">stream</option>
        </select>
        <input type="number" value={count} onChange={(e) => setCount(Number(e.target.value))} placeholder="Key count" />
        <input type="number" value={valBytes} onChange={(e) => setValBytes(Number(e.target.value))} placeholder="Val bytes" />
      </div>
      <div className="rds-ok">
        Estimated RAM: <b>~{mem.totalMb} MiB</b> ({mem.bytesPerEntry} B/key incl. jemalloc + TTL dict)
      </div>
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="rds-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="rds-modal"><RedisStudioPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="rds-tbtn" title="Redis RESP Wire Encoder, Safety Linter & RAM Sizer" aria-label="Redis Studio" onClick={onOpen}>
      <CacheDbIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __REDIS_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'redis-resp-studio: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Redis Studio',
      guide: [{ id: 'redis-resp-studio', order: 81, title: () => 'Redis RESP & Memory', description: () => 'RESP wire encoder, O(N)/TTL command linter & jemalloc RAM estimator', icon: CacheDbIcon }],
    });
  }, 'redis-resp-studio: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <RedisStudioPanel />,
  )), 'redis-resp-studio: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'redis-resp-studio-modal', order: 103, inject: () => ({ store }) },
    ModalHost,
  )), 'redis-resp-studio: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'redis-resp-studio-trigger', order: 20, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'redis-resp-studio: trigger');
}

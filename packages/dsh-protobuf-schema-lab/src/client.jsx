import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { emitTypeScriptFromProto, parseProtoSchema } from './proto-core.mjs';

const PLUGIN_ID = 'dsh-protobuf-schema-lab';
const TAB_KIND = 'protobuf-schema-lab';
export const inject = ['slots'];

const SAMPLE_PROTO = `syntax = "proto3";
package gateway.v1;

enum Tier {
  TIER_UNSPECIFIED = 0;
  TIER_FAST = 1;
  TIER_PRO = 2;
}

message ChatRequest {
  string session_id = 1;
  repeated string messages = 2;
  Tier tier = 3;
  map<string, string> metadata = 4;
}

message ChatReply {
  string reply = 1;
  int64 tokens_used = 2;
}

service InferenceService {
  rpc Complete (ChatRequest) returns (ChatReply);
}`;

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

function CubeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
      <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
      <line x1="12" y1="22.08" x2="12" y2="12" />
    </svg>
  );
}

function ProtoLabPanel({ onClose }) {
  const [proto, setProto] = useState(SAMPLE_PROTO);
  const [notice, setNotice] = useState('');

  const parsed = useMemo(() => parseProtoSchema(proto), [proto]);
  const ts = useMemo(() => emitTypeScriptFromProto(parsed), [parsed]);

  const copyTs = async () => {
    try {
      await navigator.clipboard.writeText(ts);
      setNotice('Copied generated TypeScript definitions.');
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="pro-panel">
      <div className="pro-head">
        <strong>Protobuf Schema Lab</strong>
        <div className="pro-row">
          <button type="button" className="pro-primary" onClick={copyTs}>Copy TS</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <textarea rows={9} value={proto} onChange={(e) => setProto(e.target.value)} spellCheck={false} />

      <div className="pro-stats">
        <span>Syntax: <code>{parsed.syntax}</code></span>
        <span>Messages: {parsed.messages.length}</span>
        <span>Enums: {parsed.enums.length}</span>
        <span>Services: {parsed.services.length}</span>
        <span className={parsed.warnings.length ? 'pro-warn' : 'pro-ok'}>
          {parsed.warnings.length ? `${parsed.warnings.length} issue(s)` : 'Valid Tags'}
        </span>
      </div>

      {parsed.warnings.length > 0 && <div className="pro-warnbox">{parsed.warnings.join(' · ')}</div>}
      <pre className="pro-pre">{ts}</pre>
      {notice && <div className="pro-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="pro-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="pro-modal"><ProtoLabPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="pro-tbtn" title="Offline Protobuf (.proto) Linter & TypeScript Emitter" aria-label="Protobuf Lab" onClick={onOpen}>
      <CubeIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __PROTO_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'protobuf-schema-lab: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Protobuf Lab',
      guide: [{ id: 'protobuf-schema-lab', order: 61, title: () => 'Protobuf Schema Lab', description: () => '.proto tag conflict linter, gRPC RPC inspector & TypeScript generator', icon: CubeIcon }],
    });
  }, 'protobuf-schema-lab: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <ProtoLabPanel />,
  )), 'protobuf-schema-lab: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'protobuf-schema-lab-modal', order: 83, inject: () => ({ store }) },
    ModalHost,
  )), 'protobuf-schema-lab: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'protobuf-schema-lab-trigger', order: 40, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'protobuf-schema-lab: trigger');
}

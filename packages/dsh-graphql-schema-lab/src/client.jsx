import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { generateOperationSkeleton, parseGraphqlSdl } from './gql-core.mjs';

const PLUGIN_ID = 'dsh-graphql-schema-lab';
const TAB_KIND = 'graphql-schema-lab';
export const inject = ['slots'];

const SAMPLE_SDL = `scalar DateTime

enum Role {
  ADMIN
  MEMBER
}

type User {
  id: ID!
  name: String!
  role: Role!
  posts: [Post!]!
}

type Post {
  id: ID!
  title: String!
  createdAt: DateTime!
  author: User!
}

input CreatePostInput {
  title: String!
  authorId: ID!
}

type Query {
  user(id: ID!): User
  posts(limit: Int): [Post!]!
}

type Mutation {
  createPost(input: CreatePostInput!): Post!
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

function GraphIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="12 2 21 7 21 17 12 22 3 17 3 7" />
      <circle cx="12" cy="12" r="2.2" />
    </svg>
  );
}

function GraphqlPanel({ onClose }) {
  const [sdl, setSdl] = useState(SAMPLE_SDL);
  const [selectedOp, setSelectedOp] = useState(0);
  const [notice, setNotice] = useState('');

  const parsed = useMemo(() => parseGraphqlSdl(sdl), [sdl]);
  const safeIdx = Math.min(selectedOp, Math.max(0, parsed.operations.length - 1));
  const skeleton = useMemo(() => generateOperationSkeleton(parsed, safeIdx, 2), [parsed, safeIdx]);

  const copyQuery = async () => {
    if (!skeleton.query) return;
    try {
      await navigator.clipboard.writeText(skeleton.query);
      setNotice('Copied GraphQL operation skeleton.');
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="gql-panel">
      <div className="gql-head">
        <strong>GraphQL Schema Lab</strong>
        <div className="gql-row">
          <button type="button" className="gql-primary" onClick={copyQuery}>Copy Query</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <textarea rows={8} value={sdl} onChange={(e) => setSdl(e.target.value)} spellCheck={false} />

      <div className="gql-stats">
        <span>Types: {parsed.counts.types}</span>
        <span>Inputs: {parsed.counts.inputs}</span>
        <span>Enums: {parsed.counts.enums}</span>
        <span>Ops: {parsed.counts.operations}</span>
        <span className={parsed.warnings.length ? 'gql-warn' : 'gql-ok'}>
          {parsed.warnings.length ? `${parsed.warnings.length} warning(s)` : 'Schema OK'}
        </span>
      </div>

      {parsed.warnings.length > 0 && (
        <div className="gql-warnbox">{parsed.warnings.join(' · ')}</div>
      )}

      {parsed.operations.length > 0 && (
        <>
          <div className="gql-chips">
            {parsed.operations.map((op, i) => (
              <button
                key={`${op.opKind}-${op.field.name}`}
                type="button"
                className={i === safeIdx ? 'gql-primary' : ''}
                onClick={() => setSelectedOp(i)}
              >
                {op.opKind}: {op.field.name}
              </button>
            ))}
          </div>
          <pre className="gql-pre">{skeleton.query}</pre>
          <pre className="gql-pre">{JSON.stringify(skeleton.variables, null, 2)}</pre>
        </>
      )}
      {notice && <div className="gql-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="gql-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="gql-modal"><GraphqlPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="gql-tbtn" title="Offline GraphQL SDL Explorer & Query Generator" aria-label="GraphQL Lab" onClick={onOpen}>
      <GraphIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __GQL_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'graphql-schema-lab: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'GraphQL Lab',
      guide: [{ id: 'graphql-schema-lab', order: 49, title: () => 'GraphQL Schema Lab', description: () => 'Offline GraphQL SDL explorer, type linter & operation generator', icon: GraphIcon }],
    });
  }, 'graphql-schema-lab: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <GraphqlPanel />,
  )), 'graphql-schema-lab: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'graphql-schema-lab-modal', order: 71, inject: () => ({ store }) },
    ModalHost,
  )), 'graphql-schema-lab: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'graphql-schema-lab-trigger', order: 52, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'graphql-schema-lab: trigger');
}

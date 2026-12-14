import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { auditMcpConfig } from './mcp-core.mjs';

const PLUGIN_ID = 'dsh-mcp-config-validator';
const TAB_KIND = 'mcp-config-validator';
export const inject = ['slots'];

const SAMPLE_MCP = `{
  "mcpServers": {
    "filesystem": {
      "command": "npx",
      "args": ["@modelcontextprotocol/server-filesystem", "./workspace"]
    },
    "search": {
      "command": "uvx",
      "args": ["mcp-search"],
      "env": {
        "SEARCH_API_KEY": "raw_demo_secret_value_12345"
      }
    }
  }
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

function PlugIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 22v-5M9 8V2M15 8V2" />
      <path d="M18 8v5a6 6 0 0 1-12 0V8h12z" />
    </svg>
  );
}

function McpValidatorPanel({ onClose }) {
  const [src, setSrc] = useState(SAMPLE_MCP);
  const [notice, setNotice] = useState('');

  const res = useMemo(() => {
    try { return { ok: true, data: auditMcpConfig(src) }; }
    catch (e) { return { ok: false, error: e.message }; }
  }, [src]);

  const copySanitized = async () => {
    if (!res.ok) return;
    try {
      await navigator.clipboard.writeText(res.data.sanitizedJson);
      setNotice('Copied redacted shareable mcpServers JSON.');
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="mcp-panel">
      <div className="mcp-head">
        <strong>MCP Config Validator</strong>
        <div className="mcp-row">
          {res.ok && <span className="mcp-badge">{res.data.score}/100 · {res.data.serverCount} srv</span>}
          <button type="button" className="mcp-primary" onClick={copySanitized}>Copy Sanitized</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <textarea rows={8} value={src} onChange={(e) => setSrc(e.target.value)} spellCheck={false} />

      {!res.ok ? (
        <div className="mcp-err">JSON error: {res.error}</div>
      ) : (
        <div className="mcp-list">
          {!res.data.findings.length ? (
            <div className="mcp-ok">All MCP server transports &amp; env placeholders look clean!</div>
          ) : (
            res.data.findings.map((f, i) => (
              <div key={i} className={`mcp-item sev-${f.severity}`}>
                <b>{f.severity.toUpperCase()}</b> <code>{f.rule}</code> <span>{f.message}</span>
              </div>
            ))
          )}
        </div>
      )}
      {notice && <div className="mcp-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="mcp-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="mcp-modal"><McpValidatorPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="mcp-tbtn" title="MCP Server Config Linter & Secret Sanitizer" aria-label="MCP Validator" onClick={onOpen}>
      <PlugIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __MCP_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'mcp-config-validator: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'MCP Lint',
      guide: [{ id: 'mcp-config-validator', order: 85, title: () => 'MCP Config Validator', description: () => 'mcpServers transport validator, npx -y check & env secret redactor', icon: PlugIcon }],
    });
  }, 'mcp-config-validator: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <McpValidatorPanel />,
  )), 'mcp-config-validator: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'mcp-config-validator-modal', order: 107, inject: () => ({ store }) },
    ModalHost,
  )), 'mcp-config-validator: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'mcp-config-validator-trigger', order: 16, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'mcp-config-validator: trigger');
}

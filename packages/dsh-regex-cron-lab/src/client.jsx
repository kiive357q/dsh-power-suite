import React, { useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { REGEX_PRESETS, decodeJwtOffline, evaluateCron, runRegexTest } from './lab-core.mjs';

const PLUGIN_ID = 'dsh-regex-cron-lab';
const TAB_KIND = 'regex-cron-lab';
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

function LabIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="16 18 22 12 16 6" />
      <polyline points="8 6 2 12 8 18" />
    </svg>
  );
}

function LabPanel({ onClose }) {
  const [tab, setTab] = useState('regex');
  const [pattern, setPattern] = useState(REGEX_PRESETS[1].pattern);
  const [flags, setFlags] = useState('g');
  const [sample, setSample] = useState('Released v0.5.0 and v1.2.3-rc.1 today.');
  const [replaceWith, setReplaceWith] = useState('');

  const [cronExpr, setCronExpr] = useState('*/15 9-18 * * 1-5');
  const [jwtInput, setJwtInput] = useState('');
  const [epochInput, setEpochInput] = useState(String(Math.floor(Date.now() / 1000)));
  const [b64Input, setB64Input] = useState('');
  const [b64Out, setB64Out] = useState('');

  const regexRes = runRegexTest(pattern, flags, sample, replaceWith || null);
  const cronRes = evaluateCron(cronExpr, { count: 8 });
  const jwtRes = jwtInput.trim() ? decodeJwtOffline(jwtInput) : null;

  const epochNum = Number(epochInput);
  const epochDate = Number.isFinite(epochNum) && epochInput.trim()
    ? new Date(epochNum > 1e12 ? epochNum : epochNum * 1000).toISOString()
    : 'Invalid timestamp';

  const encodeB64 = () => {
    try { setB64Out(btoa(unescape(encodeURIComponent(b64Input)))); } catch (e) { setB64Out(`Error: ${e.message}`); }
  };
  const decodeB64 = () => {
    try { setB64Out(decodeURIComponent(escape(atob(b64Input.trim())))); } catch (e) { setB64Out(`Error: ${e.message}`); }
  };

  return (
    <div className="rcl-panel">
      <div className="rcl-head">
        <strong>Regex & Cron Lab (Offline)</strong>
        {onClose && <button type="button" onClick={onClose}>×</button>}
      </div>

      <div className="rcl-tabs">
        <button type="button" aria-pressed={tab === 'regex'} onClick={() => setTab('regex')}>Regex</button>
        <button type="button" aria-pressed={tab === 'cron'} onClick={() => setTab('cron')}>Cron</button>
        <button type="button" aria-pressed={tab === 'jwt'} onClick={() => setTab('jwt')}>JWT</button>
        <button type="button" aria-pressed={tab === 'codec'} onClick={() => setTab('codec')}>Epoch/B64</button>
      </div>

      {tab === 'regex' && (
        <div className="rcl-stack">
          <div className="rcl-chips">
            {REGEX_PRESETS.map((p) => (
              <button type="button" key={p.id} onClick={() => { setPattern(p.pattern); setFlags(p.flags); }}>{p.name}</button>
            ))}
          </div>
          <div className="rcl-row">
            <input className="rcl-grow" value={pattern} onChange={(e) => setPattern(e.target.value)} placeholder="Regex pattern" />
            <input style={{ width: 52 }} value={flags} onChange={(e) => setFlags(e.target.value)} placeholder="gim" />
          </div>
          <textarea rows={3} value={sample} onChange={(e) => setSample(e.target.value)} placeholder="Test string..." />
          <input value={replaceWith} onChange={(e) => setReplaceWith(e.target.value)} placeholder="Optional replacement ($1, $2...)" />
          {!regexRes.ok ? <div className="rcl-err">{regexRes.error}</div> : (
            <div className="rcl-box">
              <div><b>{regexRes.count}</b> match(es)</div>
              {regexRes.matches.slice(0, 12).map((m, i) => (
                <div key={i} className="rcl-match"><code>@{m.index}</code> <b>{m.match}</b> {m.groups.length ? <small>{JSON.stringify(m.groups)}</small> : null}</div>
              ))}
              {regexRes.replaced !== null && <pre className="rcl-pre">{regexRes.replaced}</pre>}
            </div>
          )}
        </div>
      )}

      {tab === 'cron' && (
        <div className="rcl-stack">
          <input value={cronExpr} onChange={(e) => setCronExpr(e.target.value)} placeholder="*/15 9-18 * * 1-5" />
          {!cronRes.ok ? <div className="rcl-err">{cronRes.error}</div> : (
            <div className="rcl-box">
              <div><b>{cronRes.description}</b></div>
              <div className="rcl-muted">Next 8 runs (UTC):</div>
              <pre className="rcl-pre">{cronRes.nextRuns.join('\n')}</pre>
            </div>
          )}
        </div>
      )}

      {tab === 'jwt' && (
        <div className="rcl-stack">
          <textarea rows={3} value={jwtInput} onChange={(e) => setJwtInput(e.target.value)} placeholder="Paste JWT (decoded 100% locally in browser)..." />
          {jwtRes && (!jwtRes.ok ? <div className="rcl-err">{jwtRes.error}</div> : (
            <div className="rcl-box">
              <div>Status: <b>{jwtRes.expired === null ? 'No exp' : jwtRes.expired ? 'EXPIRED' : 'ACTIVE'}</b> {jwtRes.expiresAt ? `(${jwtRes.expiresAt})` : ''}</div>
              <pre className="rcl-pre">{JSON.stringify({ header: jwtRes.header, payload: jwtRes.payload }, null, 2)}</pre>
            </div>
          ))}
        </div>
      )}

      {tab === 'codec' && (
        <div className="rcl-stack">
          <div className="rcl-box">
            <small className="rcl-muted">Unix Epoch (sec or ms) → ISO-8601 UTC</small>
            <div className="rcl-row" style={{ marginTop: 4 }}>
              <input className="rcl-grow" value={epochInput} onChange={(e) => setEpochInput(e.target.value)} />
              <button type="button" onClick={() => setEpochInput(String(Math.floor(Date.now() / 1000)))}>Now</button>
            </div>
            <div style={{ marginTop: 6 }}><code>{epochDate}</code></div>
          </div>
          <div className="rcl-box">
            <small className="rcl-muted">Base64 UTF-8 Codec</small>
            <textarea rows={2} value={b64Input} onChange={(e) => setB64Input(e.target.value)} placeholder="Input text or Base64..." style={{ marginTop: 4 }} />
            <div className="rcl-row" style={{ marginTop: 4 }}>
              <button type="button" onClick={encodeB64}>Encode</button>
              <button type="button" onClick={decodeB64}>Decode</button>
            </div>
            {b64Out && <pre className="rcl-pre" style={{ marginTop: 6 }}>{b64Out}</pre>}
          </div>
        </div>
      )}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="rcl-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="rcl-modal"><LabPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="rcl-tbtn" title="Regex, Cron & JWT Lab" aria-label="Regex Cron Lab" onClick={onOpen}>
      <LabIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __RCL_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'regex-cron-lab: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Dev Lab',
      guide: [{ id: 'regex-cron-lab', order: 23, title: () => 'Regex & Cron Lab', description: () => 'Offline Regex, Cron, JWT, Epoch & Base64 Swiss-Army toolkit', icon: LabIcon }],
    });
  }, 'regex-cron-lab: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <LabPanel />,
  )), 'regex-cron-lab: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'regex-cron-lab-modal', order: 45, inject: () => ({ store }) },
    ModalHost,
  )), 'regex-cron-lab: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'regex-cron-lab-trigger', order: 78, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'regex-cron-lab: trigger');
}

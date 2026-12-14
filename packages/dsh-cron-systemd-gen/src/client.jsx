import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { generateSystemdBundle, generateWindowsTask } from './systemd-core.mjs';

const PLUGIN_ID = 'dsh-cron-systemd-gen';
const TAB_KIND = 'cron-systemd-gen';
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

function CogIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

function SystemdGenPanel({ onClose }) {
  const [name, setName] = useState('ai-gateway');
  const [execStart, setExecStart] = useState('/usr/bin/python3 -m uvicorn app:app --port 4000');
  const [workdir, setWorkdir] = useState('/opt/ai-gateway');
  const [calendar, setCalendar] = useState('');
  const [hardened, setHardened] = useState(true);
  const [tab, setTab] = useState('systemd');
  const [notice, setNotice] = useState('');

  const sysd = useMemo(
    () => generateSystemdBundle({ name, execStart, workingDirectory: workdir, timerOnCalendar: calendar, hardened }),
    [name, execStart, workdir, calendar, hardened],
  );
  const win = useMemo(
    () => generateWindowsTask({ name, execStart, workingDirectory: workdir, trigger: calendar ? 'Daily' : 'AtLogon' }),
    [name, execStart, workdir, calendar],
  );

  const output = tab === 'windows'
    ? win
    : sysd.timer
      ? `# ${sysd.unitName}.service\n${sysd.service}\n\n# ${sysd.unitName}.timer\n${sysd.timer}\n\n# Install:\n${sysd.installCmd}`
      : `# ${sysd.unitName}.service\n${sysd.service}\n\n# Install:\n${sysd.installCmd}`;

  const copyOut = async () => {
    try {
      await navigator.clipboard.writeText(output);
      setNotice(`Copied ${tab} config.`);
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="syd-panel">
      <div className="syd-head">
        <strong>systemd &amp; Task Gen</strong>
        <div className="syd-row">
          <button type="button" className={tab === 'systemd' ? 'syd-primary' : ''} onClick={() => setTab('systemd')}>systemd</button>
          <button type="button" className={tab === 'windows' ? 'syd-primary' : ''} onClick={() => setTab('windows')}>Windows PS</button>
          <button type="button" onClick={copyOut}>Copy</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="syd-grid">
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Service name" />
        <input type="text" value={workdir} onChange={(e) => setWorkdir(e.target.value)} placeholder="WorkingDirectory" />
        <input type="text" value={execStart} onChange={(e) => setExecStart(e.target.value)} placeholder="ExecStart command" />
        <input type="text" value={calendar} onChange={(e) => setCalendar(e.target.value)} placeholder="Optional OnCalendar (e.g. *-*-* 03:00:00)" />
      </div>

      <label className="syd-chk">
        <input type="checkbox" checked={hardened} onChange={(e) => setHardened(e.target.checked)} />
        Enable systemd sandboxing (NoNewPrivileges, ProtectSystem=strict, PrivateTmp)
      </label>

      <pre className="syd-pre">{output}</pre>
      {notice && <div className="syd-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="syd-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="syd-modal"><SystemdGenPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="syd-tbtn" title="Hardened systemd Unit & Windows Scheduled Task Generator" aria-label="systemd Gen" onClick={onOpen}>
      <CogIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __SYSD_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'cron-systemd-gen: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'systemd Gen',
      guide: [{ id: 'cron-systemd-gen', order: 66, title: () => 'systemd & Task Gen', description: () => 'Hardened Linux systemd .service/.timer & Windows Task Scheduler builder', icon: CogIcon }],
    });
  }, 'cron-systemd-gen: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <SystemdGenPanel />,
  )), 'cron-systemd-gen: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'cron-systemd-gen-modal', order: 88, inject: () => ({ store }) },
    ModalHost,
  )), 'cron-systemd-gen: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'cron-systemd-gen-trigger', order: 35, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'cron-systemd-gen: trigger');
}

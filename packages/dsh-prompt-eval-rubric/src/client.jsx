import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { evaluateRubric } from './eval-core.mjs';

const PLUGIN_ID = 'dsh-prompt-eval-rubric';
const TAB_KIND = 'prompt-eval-rubric';
export const inject = ['slots'];

const SAMPLE_RUBRIC = JSON.stringify([
  { label: 'Valid JSON output', type: 'valid_json', weight: 30 },
  { label: 'Required schema keys', type: 'json_keys', value: ['status', 'summary', 'actions'], weight: 30 },
  { label: 'No AI boilerplate', type: 'not_contains', value: 'as an ai language model', weight: 20 },
  { label: 'Concise (<500 chars)', type: 'max_chars', value: 500, weight: 20 },
], null, 2);

const SAMPLE_OUTPUT = `{
  "status": "ok",
  "summary": "Latency stabilized at 18ms after enabling connection pooling.",
  "actions": ["keep pool_size=16", "monitor p99"]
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

function CheckListIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 11l3 3L22 4" />
      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
    </svg>
  );
}

function PromptEvalPanel({ onClose }) {
  const [rubricJson, setRubricJson] = useState(SAMPLE_RUBRIC);
  const [output, setOutput] = useState(SAMPLE_OUTPUT);
  const [notice, setNotice] = useState('');

  const report = useMemo(() => {
    try {
      return { ok: true, data: evaluateRubric(output, JSON.parse(rubricJson)) };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }, [rubricJson, output]);

  const copyMd = async () => {
    if (!report.ok) return;
    try {
      await navigator.clipboard.writeText(report.data.markdown);
      setNotice('Copied Markdown scorecard.');
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  return (
    <div className="evl-panel">
      <div className="evl-head">
        <strong>Prompt Eval Rubric</strong>
        <div className="evl-row">
          <button type="button" className="evl-primary" onClick={copyMd}>Copy Markdown</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="evl-grid2">
        <textarea rows={7} value={rubricJson} onChange={(e) => setRubricJson(e.target.value)} spellCheck={false} />
        <textarea rows={7} value={output} onChange={(e) => setOutput(e.target.value)} spellCheck={false} />
      </div>

      {!report.ok ? (
        <div className="evl-err">Rubric JSON error: {report.error}</div>
      ) : (
        <>
          <div className="evl-score">
            <strong>Score: {report.data.scorePct}%</strong>
            <span>{report.data.passedCount}/{report.data.totalChecks} checks passed ({report.data.earnedWeight}/{report.data.totalWeight} pts)</span>
          </div>
          <div className="evl-list">
            {report.data.results.map((r) => (
              <div key={r.index} className={`evl-item ${r.pass ? 'is-ok' : 'is-fail'}`}>
                <b>{r.pass ? 'PASS' : 'FAIL'}</b>
                <span>{r.label}</span>
                <small>{r.detail} ({r.weight}pt)</small>
              </div>
            ))}
          </div>
        </>
      )}
      {notice && <div className="evl-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="evl-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="evl-modal"><PromptEvalPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="evl-tbtn" title="Offline Deterministic LLM Output Eval Rubric" aria-label="Prompt Eval" onClick={onOpen}>
      <CheckListIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __EVAL_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'prompt-eval-rubric: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Prompt Eval',
      guide: [{ id: 'prompt-eval-rubric', order: 69, title: () => 'Prompt Eval Rubric', description: () => 'Deterministic weighted assertions & Markdown scorecard for LLM outputs', icon: CheckListIcon }],
    });
  }, 'prompt-eval-rubric: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <PromptEvalPanel />,
  )), 'prompt-eval-rubric: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'prompt-eval-rubric-modal', order: 91, inject: () => ({ store }) },
    ModalHost,
  )), 'prompt-eval-rubric: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'prompt-eval-rubric-trigger', order: 32, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'prompt-eval-rubric: trigger');
}

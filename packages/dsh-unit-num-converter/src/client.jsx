import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { convertBytes, convertRadix, estimateLlmVram } from './calc-core.mjs';

const PLUGIN_ID = 'dsh-unit-num-converter';
const TAB_KIND = 'unit-num-converter';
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

function CalcIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="2" width="16" height="20" rx="2" />
      <line x1="8" y1="6" x2="16" y2="6" />
      <line x1="8" y1="12" x2="10" y2="12" />
      <line x1="14" y1="12" x2="16" y2="12" />
      <line x1="8" y1="16" x2="10" y2="16" />
      <line x1="14" y1="16" x2="16" y2="16" />
    </svg>
  );
}

function UnitPanel({ onClose }) {
  const [tab, setTab] = useState('vram');
  const [radixIn, setRadixIn] = useState('0xDEADBEEF');
  const [byteVal, setByteVal] = useState('16');
  const [byteUnit, setByteUnit] = useState('GiB');
  const [paramsB, setParamsB] = useState('8');
  const [bits, setBits] = useState('4.5');
  const [ctxK, setCtxK] = useState('8');

  const radixRes = useMemo(() => {
    try { return { ok: true, ...convertRadix(radixIn) }; } catch (e) { return { ok: false, error: e.message }; }
  }, [radixIn]);

  const byteRes = useMemo(() => {
    try { return { ok: true, ...convertBytes(byteVal, byteUnit) }; } catch (e) { return { ok: false, error: e.message }; }
  }, [byteVal, byteUnit]);

  const vramRes = useMemo(() => estimateLlmVram({
    paramsB: Number(paramsB),
    quantBits: Number(bits),
    contextK: Number(ctxK),
  }), [paramsB, bits, ctxK]);

  return (
    <div className="unc-panel">
      <div className="unc-head">
        <strong>Dev Calc & VRAM Lab</strong>
        {onClose && <button type="button" onClick={onClose}>×</button>}
      </div>

      <div className="unc-tabs">
        <button type="button" aria-pressed={tab === 'vram'} onClick={() => setTab('vram')}>LLM VRAM</button>
        <button type="button" aria-pressed={tab === 'radix'} onClick={() => setTab('radix')}>HEX / BIN</button>
        <button type="button" aria-pressed={tab === 'bytes'} onClick={() => setTab('bytes')}>Bytes</button>
      </div>

      {tab === 'vram' && (
        <div className="unc-card">
          <div className="unc-grid3">
            <label><small>Params (B)</small><input className="unc-input" value={paramsB} onChange={(e) => setParamsB(e.target.value)} /></label>
            <label><small>Quant Bits</small><select value={bits} onChange={(e) => setBits(e.target.value)}>
              <option value="4">INT4 (4b)</option>
              <option value="4.5">Q4_K_M (4.5b)</option>
              <option value="6.5">Q6_K (6.5b)</option>
              <option value="8">INT8 / Q8 (8b)</option>
              <option value="16">FP16 / BF16</option>
            </select></label>
            <label><small>Ctx (K)</small><input className="unc-input" value={ctxK} onChange={(e) => setCtxK(e.target.value)} /></label>
          </div>
          <div className="unc-big">~{vramRes.totalGiB} GiB <small>(Rec ≥ {vramRes.recommendedVramGb} GB)</small></div>
          <div className="unc-kv">
            <div>Weights: <b>{vramRes.weightsGiB} GiB</b></div>
            <div>KV Cache ({vramRes.contextTokens}): <b>{vramRes.kvCacheGiB} GiB</b></div>
            <div>Runtime Buffer: <b>{vramRes.runtimeOverheadGiB} GiB</b></div>
            <div>Fit Tier: <b>{vramRes.fitTier}</b></div>
          </div>
        </div>
      )}

      {tab === 'radix' && (
        <div className="unc-card">
          <input className="unc-input" style={{ width: '100%', marginBottom: 8 }} value={radixIn} onChange={(e) => setRadixIn(e.target.value)} placeholder="255, 0xFF, 0b1010, or 0o777" />
          {radixRes.ok ? (
            <div className="unc-kv">
              <div>DEC: <code>{radixRes.dec}</code></div>
              <div>HEX: <code>{radixRes.hex}</code></div>
              <div>OCT: <code>{radixRes.oct}</code></div>
              <div>BIN ({radixRes.bitLength}b): <code>{radixRes.binGrouped}</code></div>
            </div>
          ) : <div className="unc-err">{radixRes.error}</div>}
        </div>
      )}

      {tab === 'bytes' && (
        <div className="unc-card">
          <div className="unc-row" style={{ marginBottom: 8 }}>
            <input className="unc-input" value={byteVal} onChange={(e) => setByteVal(e.target.value)} />
            <select value={byteUnit} onChange={(e) => setByteUnit(e.target.value)}>
              {['B', 'KB', 'MB', 'GB', 'TB', 'KiB', 'MiB', 'GiB', 'TiB'].map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
          </div>
          {byteRes.ok ? (
            <div className="unc-kv">
              <div>Bytes: <code>{byteRes.bytes.toLocaleString()}</code></div>
              <div>SI (1000): <code>{byteRes.MB} MB · {byteRes.GB} GB</code></div>
              <div>IEC (1024): <code>{byteRes.MiB} MiB · {byteRes.GiB} GiB · {byteRes.TiB} TiB</code></div>
            </div>
          ) : <div className="unc-err">{byteRes.error}</div>}
        </div>
      )}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="unc-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="unc-modal"><UnitPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="unc-tbtn" title="Dev Calc & LLM VRAM Estimator" aria-label="Dev Calc" onClick={onOpen}>
      <CalcIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __UNC_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'unit-num-converter: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Dev Calc',
      guide: [{ id: 'unit-num-converter', order: 38, title: () => 'Dev Calc & VRAM Lab', description: () => 'BigInt HEX/BIN converter, SI/IEC bytes & local LLM VRAM estimator', icon: CalcIcon }],
    });
  }, 'unit-num-converter: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <UnitPanel />,
  )), 'unit-num-converter: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'unit-num-converter-modal', order: 60, inject: () => ({ store }) },
    ModalHost,
  )), 'unit-num-converter: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'unit-num-converter-trigger', order: 63, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'unit-num-converter: trigger');
}

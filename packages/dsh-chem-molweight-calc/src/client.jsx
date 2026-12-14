import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { analyzeChemicalFormula, calcSolutionMolarity } from './chem-core.mjs';

const PLUGIN_ID = 'dsh-chem-molweight-calc';
const TAB_KIND = 'chem-molweight-calc';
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

function FlaskIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 3h6" />
      <path d="M10 3v5.4L4.8 18.2A2 2 0 0 0 6.57 21h10.86a2 2 0 0 0 1.77-2.8L14 8.4V3" />
      <path d="M7.5 15h9" />
    </svg>
  );
}

function ChemWorkbenchPanel({ onClose }) {
  const [formula, setFormula] = useState('CuSO4.5H2O');
  const [massMg, setMassMg] = useState('249.69');
  const [volMl, setVolMl] = useState('100');

  const analysis = useMemo(() => {
    try {
      return { ok: true, data: analyzeChemicalFormula(formula) };
    } catch (e) {
      return { ok: false, error: String(e?.message ?? e) };
    }
  }, [formula]);

  const molarity = useMemo(() => {
    if (!analysis.ok) return null;
    try {
      return calcSolutionMolarity({ massMg, formulaOrMw: analysis.data.molarMass, volumeMl: volMl });
    } catch {
      return null;
    }
  }, [analysis, massMg, volMl]);

  return (
    <div className="chm-panel">
      <div className="chm-head">
        <strong>Chemistry Molar Mass &amp; Buffer Lab</strong>
        {onClose && <button type="button" onClick={onClose}>×</button>}
      </div>

      <div className="chm-row">
        <input type="text" value={formula} onChange={(e) => setFormula(e.target.value)} style={{ flex: 1 }} placeholder="Formula (e.g. C8H10N4O2, K4[Fe(CN)6])" />
        <button type="button" onClick={() => setFormula('C8H10N4O2')}>Caffeine</button>
        <button type="button" onClick={() => setFormula('K4[Fe(CN)6]')}>Ferrocyanide</button>
      </div>

      {!analysis.ok ? (
        <div className="chm-err">{analysis.error}</div>
      ) : (
        <>
          <div>
            Molar Mass: <b>{analysis.data.molarMass} g/mol</b> · Hill: <code>{analysis.data.hillFormula}</code> · Atoms: <b>{analysis.data.atomCount}</b>
          </div>
          <div className="chm-bar">
            {analysis.data.composition.map((c) => (
              <div key={c.symbol} className="chm-el">
                <span><b>{c.symbol}</b> × {c.count} ({c.atomicWeight} u)</span>
                <span>{c.massContribution} g/mol · <b>{c.massPercent}%</b></span>
              </div>
            ))}
          </div>

          <div className="chm-row">
            <input type="text" value={massMg} onChange={(e) => setMassMg(e.target.value)} placeholder="Mass (mg)" />
            <input type="text" value={volMl} onChange={(e) => setVolMl(e.target.value)} placeholder="Volume (mL)" />
          </div>
          {molarity && (
            <div>
              Concentration: <b>{molarity.millimolar} mM</b> ({molarity.molar} M / {molarity.micromolar} µM)
            </div>
          )}
        </>
      )}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="chm-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="chm-modal"><ChemWorkbenchPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="chm-tbtn" title="Chemistry Molar Mass & Buffer Lab" aria-label="Chem Molar Mass" onClick={onOpen}>
      <FlaskIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __CHEM_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'chem-molweight-calc: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Chem / Molar',
      guide: [{ id: 'chem-molweight-calc', order: 93, title: () => 'Chemistry Molar Mass Lab', description: () => 'IUPAC molar mass, nested/hydrate stoichiometry & buffer molarity calculator', icon: FlaskIcon }],
    });
  }, 'chem-molweight-calc: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <ChemWorkbenchPanel />,
  )), 'chem-molweight-calc: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'chem-molweight-calc-modal', order: 115, inject: () => ({ store }) },
    ModalHost,
  )), 'chem-molweight-calc: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'chem-molweight-calc-trigger', order: 8, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'chem-molweight-calc: trigger');
}

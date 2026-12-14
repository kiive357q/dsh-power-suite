import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeChemicalFormula, calcSolutionMolarity, calcStockDilution } from '../src/chem-core.mjs';

test('analyzeChemicalFormula computes IUPAC molar mass for organic, bracketed and hydrate formulas', () => {
  const caffeine = analyzeChemicalFormula('C8H10N4O2');
  assert.equal(caffeine.hillFormula, 'C8H10N4O2');
  assert.ok(Math.abs(caffeine.molarMass - 194.194) < 0.02);

  const hydrate = analyzeChemicalFormula('CuSO4.5H2O');
  assert.ok(Math.abs(hydrate.molarMass - 249.681) < 0.05);

  const complex = analyzeChemicalFormula('K4[Fe(CN)6]');
  assert.equal(complex.atomCount, 17);
  assert.ok(Math.abs(complex.molarMass - 368.345) < 0.05);
});

test('calcSolutionMolarity and calcStockDilution compute accurate lab buffer concentrations', () => {
  const sol = calcSolutionMolarity({ massMg: 584.4, formulaOrMw: 'NaCl', volumeMl: 100 });
  assert.ok(Math.abs(sol.millimolar - 100) < 0.2);

  const dil = calcStockDilution({ stockMm: 100, targetMm: 5, finalVolumeMl: 50 });
  assert.equal(dil.stockVolumeMl, 2.5);
  assert.equal(dil.solventVolumeMl, 47.5);
});

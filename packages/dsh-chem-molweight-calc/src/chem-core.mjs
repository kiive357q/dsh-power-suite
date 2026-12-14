export const ATOMIC_WEIGHTS = {
  H: 1.008, He: 4.0026, Li: 6.94, Be: 9.0122, B: 10.81, C: 12.011, N: 14.007, O: 15.999,
  F: 18.998, Ne: 20.180, Na: 22.990, Mg: 24.305, Al: 26.982, Si: 28.085, P: 30.974, S: 32.06,
  Cl: 35.45, Ar: 39.948, K: 39.098, Ca: 40.078, Sc: 44.956, Ti: 47.867, V: 50.942, Cr: 51.996,
  Mn: 54.938, Fe: 55.845, Co: 58.933, Ni: 58.693, Cu: 63.546, Zn: 65.38, Ga: 69.723, Ge: 72.630,
  As: 74.922, Se: 78.971, Br: 79.904, Kr: 83.798, Rb: 85.468, Sr: 87.62, Y: 88.906, Zr: 91.224,
  Nb: 92.906, Mo: 95.95, Ru: 101.07, Rh: 102.91, Pd: 106.42, Ag: 107.87, Cd: 112.41, In: 114.82,
  Sn: 118.71, Sb: 121.76, Te: 127.60, I: 126.90, Xe: 131.29, Cs: 132.91, Ba: 137.33, La: 138.91,
  Ce: 140.12, Nd: 144.24, Sm: 150.36, Eu: 151.96, Gd: 157.25, Yb: 173.05, Hf: 178.49, Ta: 180.95,
  W: 183.84, Re: 186.21, Os: 190.23, Ir: 192.22, Pt: 195.08, Au: 196.97, Hg: 200.59, Tl: 204.38,
  Pb: 207.2, Bi: 208.98, Th: 232.04, U: 238.03,
};

function parseSegment(seg) {
  const stack = [new Map()];
  let i = 0;
  const n = seg.length;

  const readNumber = () => {
    let start = i;
    while (i < n && /[0-9.]/.test(seg[i])) i += 1;
    if (i === start) return 1;
    const val = Number(seg.slice(start, i));
    if (!Number.isFinite(val) || val <= 0) throw new Error(`Invalid stoichiometry number near "${seg.slice(start, i)}"`);
    return val;
  };

  while (i < n) {
    const ch = seg[i];
    if (ch === '(' || ch === '[') {
      stack.push(new Map());
      i += 1;
    } else if (ch === ')' || ch === ']') {
      if (stack.length < 2) throw new Error(`Unmatched closing bracket "${ch}" in "${seg}"`);
      i += 1;
      const mult = readNumber();
      const top = stack.pop();
      const target = stack[stack.length - 1];
      for (const [el, cnt] of top.entries()) {
        target.set(el, (target.get(el) || 0) + cnt * mult);
      }
    } else if (/[A-Z]/.test(ch)) {
      let sym = ch;
      i += 1;
      if (i < n && /[a-z]/.test(seg[i])) {
        sym += seg[i];
        i += 1;
      }
      if (!(sym in ATOMIC_WEIGHTS)) {
        throw new Error(`Unknown element symbol "${sym}"`);
      }
      const mult = readNumber();
      const target = stack[stack.length - 1];
      target.set(sym, (target.get(sym) || 0) + mult);
    } else {
      throw new Error(`Unexpected character "${ch}" in formula "${seg}"`);
    }
  }

  if (stack.length !== 1) throw new Error(`Unclosed group bracket in "${seg}"`);
  return stack[0];
}

export function analyzeChemicalFormula(formula) {
  const clean = String(formula ?? '').trim().replace(/\s+/g, '');
  if (!clean) throw new Error('Formula cannot be empty');

  const parts = clean.split(/[·•*]|(?<=[A-Za-z0-9)\]])\.(?=[0-9A-Z([\]])/);
  const totals = new Map();

  for (const rawPart of parts) {
    if (!rawPart) continue;
    const m = rawPart.match(/^(\d+(?:\.\d+)?)(.+)$/);
    const leadMult = m ? Number(m[1]) : 1;
    const body = m ? m[2] : rawPart;
    const sub = parseSegment(body);
    for (const [el, cnt] of sub.entries()) {
      totals.set(el, (totals.get(el) || 0) + cnt * leadMult);
    }
  }

  if (!totals.size) throw new Error(`No elements parsed from "${formula}"`);

  let molarMass = 0;
  let atomCount = 0;
  for (const [el, cnt] of totals.entries()) {
    molarMass += ATOMIC_WEIGHTS[el] * cnt;
    atomCount += cnt;
  }

  const elements = [...totals.keys()];
  const hasC = totals.has('C');
  elements.sort((a, b) => {
    if (hasC) {
      if (a === 'C') return -1;
      if (b === 'C') return 1;
      if (a === 'H') return -1;
      if (b === 'H') return 1;
    }
    return a.localeCompare(b);
  });

  const hillFormula = elements
    .map((el) => {
      const c = totals.get(el);
      const disp = Number.isInteger(c) ? (c === 1 ? '' : String(c)) : c.toFixed(2);
      return `${el}${disp}`;
    })
    .join('');

  const composition = elements.map((el) => {
    const count = totals.get(el);
    const mass = ATOMIC_WEIGHTS[el] * count;
    return {
      symbol: el,
      atomicWeight: ATOMIC_WEIGHTS[el],
      count,
      massContribution: Number(mass.toFixed(4)),
      massPercent: Number(((mass / molarMass) * 100).toFixed(2)),
    };
  });

  return {
    input: clean,
    hillFormula,
    molarMass: Number(molarMass.toFixed(4)),
    atomCount: Number(atomCount.toFixed(4)),
    composition,
  };
}

export function calcSolutionMolarity({ massMg, formulaOrMw, volumeMl }) {
  const mg = Number(massMg);
  const ml = Number(volumeMl);
  if (!Number.isFinite(mg) || mg <= 0) throw new Error('massMg must be > 0');
  if (!Number.isFinite(ml) || ml <= 0) throw new Error('volumeMl must be > 0');

  const rawMw = Number(formulaOrMw);
  const mw = Number.isFinite(rawMw) && rawMw > 0
    ? rawMw
    : analyzeChemicalFormula(String(formulaOrMw)).molarMass;

  const moles = (mg / 1000) / mw;
  const liters = ml / 1000;
  const molar = moles / liters;
  return {
    massMg: mg,
    molarMass: Number(mw.toFixed(4)),
    volumeMl: ml,
    molar: Number(molar.toFixed(6)),
    millimolar: Number((molar * 1e3).toFixed(4)),
    micromolar: Number((molar * 1e6).toFixed(2)),
  };
}

export function calcStockDilution({ stockMm, targetMm, finalVolumeMl }) {
  const c1 = Number(stockMm);
  const c2 = Number(targetMm);
  const v2 = Number(finalVolumeMl);
  if (!Number.isFinite(c1) || c1 <= 0 || !Number.isFinite(c2) || c2 <= 0 || !Number.isFinite(v2) || v2 <= 0) {
    throw new Error('All dilution concentrations and volumes must be > 0');
  }
  if (c2 > c1) throw new Error('Target concentration cannot exceed stock concentration');
  const stockMl = (c2 * v2) / c1;
  return {
    stockVolumeMl: Number(stockMl.toFixed(4)),
    stockVolumeUl: Number((stockMl * 1000).toFixed(2)),
    solventVolumeMl: Number((v2 - stockMl).toFixed(4)),
  };
}

import { analyzeChemicalFormula, calcSolutionMolarity } from './chem-core.mjs';

export const name = 'chem-molweight-calc';
export const inject = ['webServer'];

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

export async function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/chem-calc-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/chem-calc-api'.length) || '/';
        if (req.method === 'GET' && sub === '/formula') {
          sendJson(res, 200, { ok: true, ...analyzeChemicalFormula(url.searchParams.get('q') || 'C8H10N4O2') });
          return;
        }
        if (req.method === 'GET' && sub === '/molarity') {
          sendJson(res, 200, {
            ok: true,
            ...calcSolutionMolarity({
              massMg: url.searchParams.get('massMg') || 100,
              formulaOrMw: url.searchParams.get('formula') || 'NaCl',
              volumeMl: url.searchParams.get('volMl') || 50,
            }),
          });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'chem-molweight-calc: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'mol-mass',
      description: 'Compute IUPAC molar mass (g/mol), Hill formula & elemental mass-% composition offline (zero tokens)',
      input: { hint: '<formula>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '').trim();
        if (!raw) return { kind: 'error', text: 'Usage: /mol-mass CuSO4.5H2O' };
        try {
          const r = analyzeChemicalFormula(raw);
          const comp = r.composition.map((c) => `${c.symbol}×${c.count} (${c.massPercent}%)`).join(', ');
          return {
            kind: 'success',
            text: `${r.input} [Hill: ${r.hillFormula}] => ${r.molarMass} g/mol (${r.atomCount} atoms)\n  Composition: ${comp}`,
          };
        } catch (err) {
          return { kind: 'error', text: String(err?.message ?? err) };
        }
      },
    }), 'chem-molweight-calc: /mol-mass');

    cmdCtx.effect(() => commands.register({
      name: 'molarity',
      description: 'Compute solution molarity (M / mM / uM) from mass (mg), formula/MW, and volume (mL) offline',
      input: { hint: '<massMg> <formulaOrMw> <volumeMl>' },
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        if (parts.length < 3) return { kind: 'error', text: 'Usage: /molarity 292.2 NaCl 50' };
        try {
          const r = calcSolutionMolarity({ massMg: parts[0], formulaOrMw: parts[1], volumeMl: parts[2] });
          return {
            kind: 'success',
            text: `${r.massMg} mg (MW ${r.molarMass} g/mol) in ${r.volumeMl} mL => ${r.molar} M | ${r.millimolar} mM | ${r.micromolar} µM`,
          };
        } catch (err) {
          return { kind: 'error', text: String(err?.message ?? err) };
        }
      },
    }), 'chem-molweight-calc: /molarity');
  });
}

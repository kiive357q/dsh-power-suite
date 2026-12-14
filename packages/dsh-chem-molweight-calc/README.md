# dsh-chem-molweight-calc

Offline scientific chemistry & wet-lab buffer workbench for **DeepSeek Harness (`0.2.2-rc.5+`)**: parses nested and hydrate chemical formulas (`C8H10N4O2`, `Ca(OH)2`, `K4[Fe(CN)6]`, `CuSO4.5H2O`) across IUPAC standard atomic weights and calculates solution molarity & dilutions.

## Slash Commands
- `/mol-mass <formula>` — Compute IUPAC molar mass (`g/mol`), Hill formula, and elemental mass-% breakdown.
- `/molarity <massMg> <formulaOrMw> <volumeMl>` — Compute solution concentration (`M`, `mM`, `uM`).

## Local HTTP API
- `GET /chem-calc-api/formula?q=CuSO4.5H2O`
- `GET /chem-calc-api/molarity?massMg=100&formula=NaCl&volMl=50`

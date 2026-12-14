// Offline JSONC parser & TypeScript tsconfig.json strictness / ESM auditor

export function parseJsonc(rawText) {
  const src = String(rawText ?? '');
  let out = '';
  let inStr = false;
  let escape = false;

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    const next = src[i + 1];
    if (inStr) {
      out += ch;
      if (escape) escape = false;
      else if (ch === '\\') escape = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') { inStr = true; out += ch; continue; }
    if (ch === '/' && next === '/') {
      while (i < src.length && src[i] !== '\n') i++;
      out += '\n';
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++;
      i++;
      continue;
    }
    out += ch;
  }

  // Strip trailing commas outside strings
  const cleaned = out.replace(/,\s*([}\]])/g, '$1');
  return JSON.parse(cleaned);
}

export function auditTsConfig(rawJsonc) {
  const cfg = parseJsonc(rawJsonc);
  const co = cfg?.compilerOptions || {};
  const findings = [];
  const recommendedPatch = {};

  if (co.strict !== true) {
    findings.push({ severity: 'error', rule: 'TS_NO_STRICT', message: 'Enable "strict": true for null safety and strict type checking.' });
    recommendedPatch.strict = true;
  }
  if (co.noUncheckedIndexedAccess !== true) {
    findings.push({ severity: 'warn', rule: 'TS_INDEXED_ACCESS', message: 'Consider "noUncheckedIndexedAccess": true to prevent undefined array/record bugs.' });
    recommendedPatch.noUncheckedIndexedAccess = true;
  }
  if (co.isolatedModules !== true && co.verbatimModuleSyntax !== true) {
    findings.push({ severity: 'warn', rule: 'TS_ISOLATED_MODULES', message: 'Enable "isolatedModules": true (or "verbatimModuleSyntax": true) for esbuild/SWC/Vite compatibility.' });
    recommendedPatch.isolatedModules = true;
  }
  if (co.skipLibCheck !== true) {
    findings.push({ severity: 'info', rule: 'TS_SKIP_LIB_CHECK', message: 'Set "skipLibCheck": true for faster builds without third-party .d.ts noise.' });
    recommendedPatch.skipLibCheck = true;
  }
  if (co.forceConsistentCasingInFileNames !== true) {
    findings.push({ severity: 'warn', rule: 'TS_CASE_SENSITIVITY', message: 'Set "forceConsistentCasingInFileNames": true to prevent Windows/macOS vs Linux CI breaks.' });
    recommendedPatch.forceConsistentCasingInFileNames = true;
  }

  const target = String(co.target || '').toLowerCase();
  if (target === 'es3' || target === 'es5' || target === 'es6' || target === 'es2015') {
    findings.push({ severity: 'warn', rule: 'TS_LEGACY_TARGET', message: `Legacy target "${co.target}" emits bloated polyfill helpers; prefer "ES2022" or "ESNext".` });
    recommendedPatch.target = 'ES2022';
  }

  const modRes = String(co.moduleResolution || '').toLowerCase();
  if (modRes === 'node' || modRes === 'classic') {
    findings.push({ severity: 'warn', rule: 'TS_LEGACY_MODRES', message: `"moduleResolution": "${co.moduleResolution}" ignores package.json exports; prefer "NodeNext" or "Bundler".` });
    recommendedPatch.moduleResolution = 'Bundler';
  }

  if (co.allowJs === true && co.checkJs !== true) {
    findings.push({ severity: 'info', rule: 'TS_UNCHECKED_JS', message: '"allowJs": true without "checkJs": true leaves JS files untyped.' });
  }

  let score = 100;
  for (const f of findings) {
    if (f.severity === 'error') score -= 30;
    else if (f.severity === 'warn') score -= 12;
    else score -= 4;
  }
  score = Math.max(0, score);
  const grade = score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : score >= 40 ? 'D' : 'F';

  return {
    score,
    grade,
    extends: cfg?.extends ?? null,
    target: co.target ?? '(default)',
    module: co.module ?? '(default)',
    moduleResolution: co.moduleResolution ?? '(default)',
    findings,
    recommendedPatch,
  };
}

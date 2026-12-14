// Offline multi-language Cyclomatic Complexity, Nesting Depth, SLOC & Debt Scanner

const BRANCH_PATTERNS = [
  /\bif\s*[\s(]/g,
  /\belif\b/g,
  /\bfor\s*[\s(]/g,
  /\bwhile\s*[\s(]/g,
  /\bcase\s+/g,
  /\bcatch\s*[\s(]/g,
  /\bexcept\b/g,
  /&&/g,
  /\|\|/g,
  /\?\?(?!=)/g,
];

export function analyzeSourceHealth(rawCode, filename = 'snippet.js') {
  const lines = String(rawCode ?? '').split(/\r?\n/);
  const isPy = /\.py$/i.test(filename);
  let sloc = 0;
  let commentLines = 0;
  let blankLines = 0;
  let braceDepth = 0;
  let maxNesting = 0;
  const debtMarkers = [];

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();
    if (!trimmed) { blankLines++; continue; }

    const debt = /\b(TODO|FIXME|HACK|XXX)\b[:\s]*(.*)/i.exec(trimmed);
    if (debt) {
      debtMarkers.push({ line: i + 1, tag: debt[1].toUpperCase(), note: debt[2].slice(0, 80) });
    }

    if (trimmed.startsWith('//') || trimmed.startsWith('#') || trimmed.startsWith('/*') || trimmed.startsWith('*')) {
      commentLines++;
      continue;
    }
    sloc++;

    if (isPy) {
      const spaces = raw.replace(/\t/g, '    ').match(/^ */)[0].length;
      const depth = Math.floor(spaces / 4);
      if (depth > maxNesting) maxNesting = depth;
    } else {
      for (const ch of trimmed) {
        if (ch === '{') {
          braceDepth++;
          if (braceDepth > maxNesting) maxNesting = braceDepth;
        } else if (ch === '}') {
          braceDepth = Math.max(0, braceDepth - 1);
        }
      }
    }
  }

  // Strip string literals & line comments before counting decision points
  const stripped = String(rawCode ?? '')
    .replace(/(["'`])(?:\\.|(?!\1)[^\\\r\n])*\1/g, '""')
    .replace(/\/\/[^\n]*/g, '')
    .replace(/#[^\n]*/g, '');

  let complexity = 1;
  for (const rx of BRANCH_PATTERNS) {
    const hits = stripped.match(rx);
    if (hits) complexity += hits.length;
  }

  const fnMatches = stripped.match(/\b(?:function\s+[A-Za-z0-9_]+|def\s+[A-Za-z0-9_]+|func\s+[A-Za-z0-9_]+|fn\s+[A-Za-z0-9_]+)\b|=>\s*\{/g) || [];
  const functionCount = Math.max(1, fnMatches.length);
  const avgComplexity = Math.round((complexity / functionCount) * 10) / 10;

  let risk = 'low';
  if (complexity > 35 || maxNesting > 6) risk = 'high';
  else if (complexity > 18 || maxNesting > 4) risk = 'moderate';

  return {
    filename,
    totalLines: lines.length,
    sloc,
    commentLines,
    blankLines,
    functionCount,
    cyclomaticComplexity: complexity,
    avgComplexityPerFn: avgComplexity,
    maxNesting,
    debtCount: debtMarkers.length,
    debtMarkers,
    risk,
  };
}

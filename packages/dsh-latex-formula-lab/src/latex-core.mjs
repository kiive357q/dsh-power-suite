// Offline LaTeX & Markdown-math delimiter, brace, environment & \left/\right linter

export const LATEX_SNIPPETS = [
  { label: 'Softmax', code: '\\text{softmax}(z_i) = \\frac{e^{z_i}}{\\sum_{j=1}^{K} e^{z_j}}' },
  { label: 'Attention', code: '\\text{Attention}(Q,K,V) = \\text{softmax}\\left(\\frac{QK^\\top}{\\sqrt{d_k}}\\right)V' },
  { label: 'Cross-Entropy', code: '\\mathcal{L}_{\\text{CE}} = -\\sum_{i=1}^{N} y_i \\log(\\hat{y}_i)' },
  { label: 'Matrix 2x2', code: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}' },
  { label: 'Piecewise', code: 'f(x) = \\begin{cases} x^2 & x \\ge 0 \\\\ 0 & x < 0 \\end{cases}' },
];

export function lintLatexMath(rawText) {
  const withoutCode = String(rawText ?? '').replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]+`/g, '');
  const lines = withoutCode.split(/\r?\n/);
  const issues = [];
  const envStack = [];
  let braceDepth = 0;

  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i].replace(/(?<!\\)%.*$/, '');
    const lineNo = i + 1;

    for (let c = 0; c < ln.length; c++) {
      if (ln[c] === '\\') { c++; continue; }
      if (ln[c] === '{') braceDepth++;
      else if (ln[c] === '}') {
        braceDepth--;
        if (braceDepth < 0) {
          issues.push({ severity: 'error', rule: 'LATEX_UNMATCHED_BRACE', line: lineNo, message: 'Unexpected closing "}" without matching "{".' });
          braceDepth = 0;
        }
      }
    }

    for (const m of ln.matchAll(/\\(begin|end)\s*\{([^}]+)\}/g)) {
      const [, kind, env] = m;
      if (kind === 'begin') {
        envStack.push({ env, line: lineNo });
      } else {
        const top = envStack.pop();
        if (!top) {
          issues.push({ severity: 'error', rule: 'LATEX_UNMATCHED_END', line: lineNo, message: `\\end{${env}} has no matching \\begin.` });
        } else if (top.env !== env) {
          issues.push({ severity: 'error', rule: 'LATEX_MISMATCHED_ENV', line: lineNo, message: `\\end{${env}} closes \\begin{${top.env}} opened at L${top.line}.` });
        }
      }
    }

    const leftCount = (ln.match(/\\left\b/g) || []).length;
    const rightCount = (ln.match(/\\right\b/g) || []).length;
    if (leftCount !== rightCount) {
      issues.push({ severity: 'warn', rule: 'LATEX_LEFT_RIGHT', line: lineNo, message: `Unbalanced \\left (${leftCount}) vs \\right (${rightCount}) on line ${lineNo}.` });
    }

    if (/\\frac\s*[A-Za-z0-9]\b/.test(ln)) {
      issues.push({ severity: 'warn', rule: 'LATEX_FRAC_BRACES', line: lineNo, message: 'Prefer explicit braces \\frac{a}{b} over shorthand \\frac ab.' });
    }

    // Check unescaped currency $100 ... $200 turning prose into math
    const currencyHits = ln.match(/(?<!\\)\$\d+(?:,\d{3})*(?:\.\d+)?/g) || [];
    if (currencyHits.length >= 2) {
      issues.push({
        severity: 'warn',
        rule: 'MD_CURRENCY_COLLISION',
        line: lineNo,
        message: `Two unescaped dollar amounts (${currencyHits.slice(0, 2).join(', ')}) on one line will trigger accidental inline math; escape as \\$.`,
      });
    }
  }

  if (braceDepth > 0) {
    issues.push({ severity: 'error', rule: 'LATEX_UNCLOSED_BRACE', line: lines.length, message: `${braceDepth} unclosed "{" brace(s) at end of input.` });
  }
  for (const unclosed of envStack) {
    issues.push({ severity: 'error', rule: 'LATEX_UNCLOSED_ENV', line: unclosed.line, message: `Unclosed \\begin{${unclosed.env}} opened at L${unclosed.line}.` });
  }

  return {
    valid: !issues.some((x) => x.severity === 'error'),
    issueCount: issues.length,
    issues,
  };
}

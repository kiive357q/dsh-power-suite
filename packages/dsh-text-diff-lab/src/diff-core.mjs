/**
 * Pure zero-dependency LCS line diff engine, similarity calculator & unified patch formatter.
 */

export function diffLines(leftText, rightText, { ignoreWhitespace = false } = {}) {
  const norm = (s) => (ignoreWhitespace ? s.trim().replace(/\s+/g, ' ') : s);
  const a = String(leftText ?? '').split(/\r?\n/);
  const b = String(rightText ?? '').split(/\r?\n/);

  // Trim identical prefix/suffix first to keep DP compact
  let start = 0;
  while (start < a.length && start < b.length && norm(a[start]) === norm(b[start])) {
    start += 1;
  }
  let endA = a.length - 1;
  let endB = b.length - 1;
  while (endA >= start && endB >= start && norm(a[endA]) === norm(b[endB])) {
    endA -= 1;
    endB -= 1;
  }

  const midA = a.slice(start, endA + 1);
  const midB = b.slice(start, endB + 1);
  const m = midA.length;
  const n = midB.length;

  const ops = [];
  for (let i = 0; i < start; i += 1) {
    ops.push({ type: 'eq', leftLn: i + 1, rightLn: i + 1, text: b[i] });
  }

  if (m * n <= 250_000) {
    const dp = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
    for (let i = m - 1; i >= 0; i -= 1) {
      for (let j = n - 1; j >= 0; j -= 1) {
        dp[i][j] = norm(midA[i]) === norm(midB[j])
          ? dp[i + 1][j + 1] + 1
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    let i = 0, j = 0;
    while (i < m && j < n) {
      if (norm(midA[i]) === norm(midB[j])) {
        ops.push({ type: 'eq', leftLn: start + i + 1, rightLn: start + j + 1, text: midB[j] });
        i += 1; j += 1;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        ops.push({ type: 'del', leftLn: start + i + 1, rightLn: null, text: midA[i] });
        i += 1;
      } else {
        ops.push({ type: 'add', leftLn: null, rightLn: start + j + 1, text: midB[j] });
        j += 1;
      }
    }
    while (i < m) { ops.push({ type: 'del', leftLn: start + i + 1, rightLn: null, text: midA[i++] }); }
    while (j < n) { ops.push({ type: 'add', leftLn: null, rightLn: start + j + 1, text: midB[j++] }); }
  } else {
    // Graceful linear fallback for very large files
    for (let i = 0; i < m; i += 1) ops.push({ type: 'del', leftLn: start + i + 1, rightLn: null, text: midA[i] });
    for (let j = 0; j < n; j += 1) ops.push({ type: 'add', leftLn: null, rightLn: start + j + 1, text: midB[j] });
  }

  const tailLen = a.length - 1 - endA;
  for (let k = 0; k < tailLen; k += 1) {
    ops.push({ type: 'eq', leftLn: endA + 2 + k, rightLn: endB + 2 + k, text: b[endB + 1 + k] });
  }

  const additions = ops.filter((o) => o.type === 'add').length;
  const deletions = ops.filter((o) => o.type === 'del').length;
  const equal = ops.filter((o) => o.type === 'eq').length;
  const denom = Math.max(1, a.length + b.length);
  const similarityPct = Number(((2 * equal / denom) * 100).toFixed(1));

  return { additions, deletions, equal, similarityPct, ops };
}

export function formatUnifiedPatch(diff, leftLabel = 'left.txt', rightLabel = 'right.txt') {
  const lines = [`--- ${leftLabel}`, `+++ ${rightLabel}`];
  for (const op of diff.ops) {
    const p = op.type === 'add' ? '+' : op.type === 'del' ? '-' : ' ';
    lines.push(`${p}${op.text}`);
  }
  return lines.join('\n');
}

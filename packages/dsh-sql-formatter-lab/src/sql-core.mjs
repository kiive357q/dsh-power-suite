/**
 * Pure zero-dependency SQL pretty-formatter, minifier & safety linter (browser + Node safe).
 */

const MAJOR_CLAUSES = [
  'LEFT OUTER JOIN', 'RIGHT OUTER JOIN', 'FULL OUTER JOIN',
  'LEFT JOIN', 'RIGHT JOIN', 'INNER JOIN', 'CROSS JOIN', 'FULL JOIN',
  'ORDER BY', 'GROUP BY', 'PARTITION BY', 'UNION ALL',
  'SELECT', 'FROM', 'WHERE', 'HAVING', 'LIMIT', 'OFFSET',
  'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM',
  'RETURNING', 'UNION', 'EXCEPT', 'INTERSECT', 'WITH', 'ON',
];

const KEYWORDS = new Set([
  'SELECT', 'FROM', 'WHERE', 'AND', 'OR', 'NOT', 'IN', 'IS', 'NULL', 'AS', 'ON', 'JOIN',
  'LEFT', 'RIGHT', 'INNER', 'OUTER', 'FULL', 'CROSS', 'GROUP', 'BY', 'ORDER', 'ASC', 'DESC',
  'HAVING', 'LIMIT', 'OFFSET', 'UNION', 'ALL', 'DISTINCT', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END',
  'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE', 'CREATE', 'TABLE', 'INDEX', 'VIEW',
  'DROP', 'ALTER', 'TRUNCATE', 'WITH', 'RETURNING', 'EXISTS', 'BETWEEN', 'LIKE', 'ILIKE',
]);

export function formatSql(rawSql, { uppercase = true } = {}) {
  const src = String(rawSql || '').trim();
  if (!src) return '';

  // Preserve string literals while normalizing whitespace & keywords
  const literals = [];
  let s = src.replace(/'(?:''|[^'])*'/g, (m) => {
    const idx = literals.push(m) - 1;
    return `\x00STR${idx}\x00`;
  });

  s = s.replace(/\s+/g, ' ').trim();
  if (uppercase) {
    s = s.replace(/\b([A-Za-z_]+)\b/g, (m) => (KEYWORDS.has(m.toUpperCase()) ? m.toUpperCase() : m));
  }

  // Insert newlines before major clauses
  for (const clause of MAJOR_CLAUSES) {
    const re = new RegExp(`\\s+(${clause.replaceAll(' ', '\\s+')})\\b`, 'gi');
    s = s.replace(re, (_m, matched) => `\n${uppercase ? matched.toUpperCase() : matched}`);
  }
  s = s.replace(/\s+(AND|OR)\b/gi, (_m, kw) => `\n  ${uppercase ? kw.toUpperCase() : kw}`);
  s = s.replace(/;\s*/g, ';\n\n');

  // Restore string literals
  s = s.replace(/\x00STR(\d+)\x00/g, (_m, idx) => literals[Number(idx)]);
  return s.trim();
}

export function minifySql(rawSql) {
  const literals = [];
  let s = String(rawSql || '').replace(/--[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
  s = s.replace(/'(?:''|[^'])*'/g, (m) => {
    const idx = literals.push(m) - 1;
    return `\x00STR${idx}\x00`;
  });
  s = s.replace(/\s+/g, ' ').trim();
  return s.replace(/\x00STR(\d+)\x00/g, (_m, idx) => literals[Number(idx)]);
}

export function lintSql(rawSql) {
  const src = String(rawSql || '').replace(/--[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
  const stmts = src.split(';').map((x) => x.trim()).filter(Boolean);
  const findings = [];

  stmts.forEach((stmt, idx) => {
    const n = idx + 1;
    if (/\b(?:DROP\s+(?:TABLE|DATABASE|SCHEMA)|TRUNCATE\s+TABLE)\b/i.test(stmt)) {
      findings.push({ stmt: n, severity: 'high', rule: 'destructive_ddl', message: 'Destructive DDL (DROP / TRUNCATE) detected.' });
    }
    if (/^\s*DELETE\s+FROM\b/i.test(stmt) && !/\bWHERE\b/i.test(stmt)) {
      findings.push({ stmt: n, severity: 'high', rule: 'delete_without_where', message: 'DELETE without WHERE clause affects all rows!' });
    }
    if (/^\s*UPDATE\b/i.test(stmt) && !/\bWHERE\b/i.test(stmt)) {
      findings.push({ stmt: n, severity: 'high', rule: 'update_without_where', message: 'UPDATE without WHERE clause affects all rows!' });
    }
    if (/\bSELECT\s+\*/i.test(stmt)) {
      findings.push({ stmt: n, severity: 'medium', rule: 'select_star', message: 'Avoid SELECT *; explicitly list needed columns.' });
    }
    if (/\bLIKE\s+'%[^']+'/i.test(stmt)) {
      findings.push({ stmt: n, severity: 'low', rule: 'leading_wildcard_like', message: 'Leading wildcard LIKE "%..." prevents B-tree index usage.' });
    }
  });

  const high = findings.filter((f) => f.severity === 'high').length;
  return {
    statementCount: stmts.length,
    safeForReadOnly: high === 0 && !stmts.some((x) => /^\s*(?:INSERT|UPDATE|DELETE|ALTER|DROP|TRUNCATE|CREATE)\b/i.test(x)),
    highRiskCount: high,
    findings,
  };
}

import assert from 'node:assert/strict';

export function mergeUI(rows, results) {
  const names = new Set(rows.map((r) => r.name));
  const byName = new Map(results.map((r) => [r.name, r]));
  assert.equal(names.size, rows.length);
  assert.equal(byName.size, results.length, 'duplicate browser result');
  for (const name of byName.keys())
    assert(names.has(name), 'unknown browser result');
  const summary = {
    mount: 0,
    modal: 0,
    local: 0,
    offline: 0,
    failed: 0,
    skipped: 0,
    errors: 0,
    domains: {},
  };
  for (const row of rows) {
    const item = byName.get(row.name);
    if (!item) {
      row.reason = 'not run';
      summary.skipped++;
      continue;
    }
    row.browser = item;
    summary.errors += item.errors;
    if (item.mount) summary.mount++;
    if (item.modal) summary.modal++;
    row.reason = item.failure || (item.errors ? 'browser error' : null);
    row.ui = !!(item.mount && item.modal && item.ui && !row.reason);
    if (!row.ui) {
      row.reason ??= 'missing assertion';
      summary.failed++;
      continue;
    }
    assert(['offline-error', 'local'].includes(item.kind));
    const key = item.kind === 'local' ? 'local' : 'offline';
    summary[key]++;
    const domain = (summary.domains[item.domain] ??= { local: 0, offline: 0 });
    domain[key]++;
  }
  return summary;
}

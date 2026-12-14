// Offline RFC 3986 URL parser, tracker stripper & query builder

const TRACKING_KEYS = new Set([
  'fbclid', 'gclid', 'dclid', 'gbraid', 'wbraid', 'msclkid', 'yclid', 'ttclid',
  'mc_cid', 'mc_eid', 'igshid', 'spm', 'si', 'ref_src', 'ref_url', 'vero_id',
  '_hsenc', '_hsmi', 'mkt_tok',
]);

export function isTrackingParam(key) {
  const k = String(key ?? '').toLowerCase();
  return k.startsWith('utm_') || TRACKING_KEYS.has(k);
}

export function parseUrlBreakdown(rawUrl) {
  const u = new URL(String(rawUrl ?? '').trim());
  const params = [];
  for (const [key, value] of u.searchParams.entries()) {
    params.push({ key, value, isTracker: isTrackingParam(key) });
  }
  const warnings = [];
  if (u.username || u.password) warnings.push('Embedded credentials in URL (security risk).');
  if (u.hostname.split('.').some((label) => label.startsWith('xn--'))) {
    warnings.push(`Punycode / IDN label detected in host "${u.hostname}" (check for homograph spoofing).`);
  }
  const trackerCount = params.filter((p) => p.isTracker).length;
  return {
    href: u.href,
    protocol: u.protocol,
    hostname: u.hostname,
    port: u.port || '',
    pathname: u.pathname,
    hash: u.hash,
    hasCredentials: Boolean(u.username || u.password),
    params,
    trackerCount,
    warnings,
  };
}

export function cleanTrackingUrl(rawUrl, { sortParams = false } = {}) {
  const u = new URL(String(rawUrl ?? '').trim());
  const removed = [];
  const kept = [];
  for (const [k, v] of u.searchParams.entries()) {
    if (isTrackingParam(k)) removed.push(k);
    else kept.push([k, v]);
  }
  if (sortParams) kept.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));
  u.search = '';
  for (const [k, v] of kept) u.searchParams.append(k, v);
  return { cleanUrl: u.toString(), removed, removedCount: removed.length, keptCount: kept.length };
}

export function rebuildUrlWithParams(baseUrl, paramRows) {
  const u = new URL(String(baseUrl ?? '').trim());
  u.search = '';
  for (const row of paramRows) {
    if (row.key) u.searchParams.append(row.key, row.value ?? '');
  }
  return u.toString();
}

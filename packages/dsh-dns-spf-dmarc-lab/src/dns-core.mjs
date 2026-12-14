// Offline RFC 7208 SPF auditor, RFC 7489 DMARC builder & CAA DNS record composer

const LOOKUP_MECHS = new Set(['include', 'a', 'mx', 'ptr', 'exists', 'redirect']);

export function auditSpfRecord(rawSpf) {
  const txt = String(rawSpf ?? '').trim().replace(/^"|"$/g, '');
  const tokens = txt.split(/\s+/).filter(Boolean);
  const findings = [];

  if (!tokens.length || tokens[0].toLowerCase() !== 'v=spf1') {
    findings.push({ severity: 'error', rule: 'SPF_VERSION', message: 'SPF record must begin with "v=spf1".' });
  }

  let directLookups = 0;
  let hasTerminal = false;

  for (const tok of tokens.slice(1)) {
    const clean = tok.replace(/^[+?~-]/, '');
    const mech = clean.split(/[:=/]/)[0].toLowerCase();

    if (LOOKUP_MECHS.has(mech)) directLookups++;
    if (mech === 'ptr') {
      findings.push({ severity: 'warn', rule: 'SPF_DEPRECATED_PTR', message: 'Mechanism "ptr" is deprecated in RFC 7208 (slow & unreliable).' });
    }
    if (tok === '+all' || tok === 'all') {
      hasTerminal = true;
      findings.push({ severity: 'error', rule: 'SPF_PASS_ALL', message: '"+all" authorizes every IP on the Internet to spoof your domain!' });
    } else if (tok === '?all') {
      hasTerminal = true;
      findings.push({ severity: 'warn', rule: 'SPF_NEUTRAL_ALL', message: '"?all" provides zero anti-spoofing enforcement; use "~all" or "-all".' });
    } else if (tok === '~all' || tok === '-all' || mech === 'redirect') {
      hasTerminal = true;
    }
  }

  if (!hasTerminal) {
    findings.push({ severity: 'warn', rule: 'SPF_NO_TERMINAL', message: 'Missing terminal "-all" or "~all" mechanism.' });
  }
  if (directLookups > 10) {
    findings.push({ severity: 'error', rule: 'SPF_LOOKUP_LIMIT', message: `Direct DNS lookups (${directLookups}) exceed RFC 7208 max of 10 (causes PermError).` });
  } else if (directLookups >= 8) {
    findings.push({ severity: 'info', rule: 'SPF_NEAR_LIMIT', message: `${directLookups}/10 direct DNS lookups used (nested includes also count toward 10!).` });
  }
  if (txt.length > 255) {
    findings.push({ severity: 'info', rule: 'SPF_TXT_SPLIT', message: `Record length (${txt.length} chars) exceeds 255-byte single DNS TXT string; split into quoted chunks.` });
  }

  return {
    valid: !findings.some((f) => f.severity === 'error'),
    directLookups,
    findings,
  };
}

export function buildDmarcRecord({
  domain = 'example.com',
  policy = 'quarantine',
  subPolicy = '',
  rua = 'dmarc@example.com',
  pct = 100,
  adkim = 'r',
  aspf = 'r',
  ca = 'letsencrypt.org',
} = {}) {
  const p = ['none', 'quarantine', 'reject'].includes(policy) ? policy : 'quarantine';
  const tags = [`v=DMARC1`, `p=${p}`];
  if (subPolicy && ['none', 'quarantine', 'reject'].includes(subPolicy)) tags.push(`sp=${subPolicy}`);
  if (rua) tags.push(`rua=mailto:${String(rua).replace(/^mailto:/i, '')}`);
  if (Number(pct) < 100) tags.push(`pct=${Math.max(1, Number(pct) || 100)}`);
  if (adkim) tags.push(`adkim=${adkim}`);
  if (aspf) tags.push(`aspf=${aspf}`);

  const cleanDomain = String(domain || 'example.com').trim().replace(/^\.+|\.+$/g, '');
  const dmarcValue = tags.join('; ');
  return {
    host: `_dmarc.${cleanDomain}`,
    value: dmarcValue,
    zoneLine: `_dmarc.${cleanDomain}. 3600 IN TXT "${dmarcValue}"`,
    caaLine: `${cleanDomain}. 3600 IN CAA 0 issue "${ca}"`,
  };
}

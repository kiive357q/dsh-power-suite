/**
 * Pure IPv4 CIDR subnet calculator & Unix chmod octal <-> symbolic converter.
 */

export function parseIpv4(ipStr) {
  const parts = String(ipStr || '').trim().split('.');
  if (parts.length !== 4) throw new Error(`Invalid IPv4 address: "${ipStr}"`);
  let acc = 0;
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) throw new Error(`Invalid IPv4 octet: "${p}"`);
    const n = Number(p);
    if (n < 0 || n > 255) throw new Error(`IPv4 octet out of range: ${n}`);
    acc = ((acc << 8) | n) >>> 0;
  }
  return acc;
}

export function intToIpv4(num) {
  const u = num >>> 0;
  return [(u >>> 24) & 255, (u >>> 16) & 255, (u >>> 8) & 255, u & 255].join('.');
}

export function calculateCidr(cidrStr, testIp = '') {
  const m = /^\s*([^/\s]+)\/(\d{1,2})\s*$/.exec(String(cidrStr || ''));
  if (!m) throw new Error('Expected CIDR format like 192.168.1.0/24');
  const ipInt = parseIpv4(m[1]);
  const prefix = Number(m[2]);
  if (prefix < 0 || prefix > 32) throw new Error('CIDR prefix must be 0-32');

  const mask = prefix === 0 ? 0 : ((0xffffffff << (32 - prefix)) >>> 0);
  const wildcard = (~mask) >>> 0;
  const network = (ipInt & mask) >>> 0;
  const broadcast = (network | wildcard) >>> 0;
  const totalAddresses = 2 ** (32 - prefix);
  const usableHosts = prefix === 32 ? 1 : prefix === 31 ? 2 : Math.max(0, totalAddresses - 2);
  const firstUsable = prefix >= 31 ? network : (network + 1) >>> 0;
  const lastUsable = prefix >= 31 ? broadcast : (broadcast - 1) >>> 0;

  let containsTestIp = null;
  if (testIp && String(testIp).trim()) {
    const t = parseIpv4(testIp);
    containsTestIp = ((t & mask) >>> 0) === network;
  }

  return {
    cidr: `${intToIpv4(network)}/${prefix}`,
    prefix,
    netmask: intToIpv4(mask),
    wildcard: intToIpv4(wildcard),
    network: intToIpv4(network),
    broadcast: intToIpv4(broadcast),
    firstUsable: intToIpv4(firstUsable),
    lastUsable: intToIpv4(lastUsable),
    totalAddresses,
    usableHosts,
    containsTestIp,
  };
}

export function parseChmod(input) {
  const s = String(input || '').trim();
  let mode;
  if (/^0?[0-7]{3}$/.test(s)) {
    mode = parseInt(s.slice(-3), 8);
  } else if (/^[r-][w-][x-][r-][w-][x-][r-][w-][x-]$/.test(s)) {
    const bits = [256, 128, 64, 32, 16, 8, 4, 2, 1];
    mode = 0;
    for (let i = 0; i < 9; i += 1) {
      if (s[i] !== '-') mode |= bits[i];
    }
  } else {
    throw new Error('Expected 3-digit octal (e.g. 755) or 9-char symbolic mode (e.g. rwxr-xr-x)');
  }

  const tri = (shift) => {
    const v = (mode >> shift) & 7;
    return `${v & 4 ? 'r' : '-'}${v & 2 ? 'w' : '-'}${v & 1 ? 'x' : '-'}`;
  };
  const octal = mode.toString(8).padStart(3, '0');
  const symbolic = tri(6) + tri(3) + tri(0);
  return {
    octal,
    octal4: `0${octal}`,
    symbolic,
    command: `chmod ${octal} <file>`,
    owner: { r: Boolean(mode & 256), w: Boolean(mode & 128), x: Boolean(mode & 64) },
    group: { r: Boolean(mode & 32), w: Boolean(mode & 16), x: Boolean(mode & 8) },
    other: { r: Boolean(mode & 4), w: Boolean(mode & 2), x: Boolean(mode & 1) },
  };
}

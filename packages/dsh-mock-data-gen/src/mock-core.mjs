// Deterministic Mulberry32 PRNG mock dataset generator (browser + Node)

const FIRST_NAMES = ['Aiden', 'Bella', 'Caleb', 'Diana', 'Ethan', 'Fiona', 'Gavin', 'Hana', 'Ivan', 'Juno', 'Kai', 'Luna', 'Milo', 'Nora', 'Owen', 'Pia'];
const LAST_NAMES = ['Chen', 'Patel', 'Silva', 'Kim', 'Novak', 'Sato', 'Vance', 'Meyer', 'Lin', 'Park', 'Rossi', 'Diaz', 'Bauer', 'Ng', 'Kowalski', 'Reed'];
const DOMAINS = ['example.com', 'acme.test', 'devmail.local', 'sandbox.org'];
const ROLES = ['admin', 'editor', 'viewer', 'analyst', 'operator'];
const COUNTRIES = ['US', 'CN', 'JP', 'DE', 'GB', 'SG', 'CA', 'FR'];
const ORDER_STATUS = ['pending', 'paid', 'shipped', 'delivered', 'refunded'];
const EVENT_TYPES = ['auth.login', 'api.call', 'job.complete', 'cache.miss', 'quota.warn', 'billing.sync'];
const PRODUCTS = ['Sensor Hub', 'Edge Node', 'Vector Index', 'Thermal Probe', 'Flow Meter', 'Gateway Pro', 'Rack Switch', 'SSD Array'];
const CATEGORIES = ['hardware', 'cloud', 'telemetry', 'storage', 'networking'];

export const PRESET_NAMES = ['users', 'orders', 'events', 'products'];

export function mulberry32(seedInput) {
  let a = (Number(seedInput) >>> 0) || 42;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

function randInt(rng, min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function seededUuid(rng) {
  const hex = () => Math.floor(rng() * 16).toString(16);
  const seg = (n) => Array.from({ length: n }, hex).join('');
  return `${seg(8)}-${seg(4)}-4${seg(3)}-${['8', '9', 'a', 'b'][Math.floor(rng() * 4)]}${seg(3)}-${seg(12)}`;
}

function seededIso(rng) {
  const baseMs = Date.UTC(2026, 0, 1, 0, 0, 0);
  const offsetSec = randInt(rng, 0, 31536000);
  return new Date(baseMs + offsetSec * 1000).toISOString();
}

export function generateMockRows({ preset = 'users', count = 5, seed = 42 } = {}) {
  const safePreset = PRESET_NAMES.includes(preset) ? preset : 'users';
  const safeCount = Math.max(1, Math.min(200, Math.floor(Number(count) || 5)));
  const rng = mulberry32(seed);
  const rows = [];

  for (let i = 1; i <= safeCount; i++) {
    if (safePreset === 'users') {
      const first = pick(rng, FIRST_NAMES);
      const last = pick(rng, LAST_NAMES);
      const domain = pick(rng, DOMAINS);
      rows.push({
        id: seededUuid(rng),
        name: `${first} ${last}`,
        email: `${first.toLowerCase()}.${last.toLowerCase()}${i}@${domain}`,
        role: pick(rng, ROLES),
        country: pick(rng, COUNTRIES),
        active: rng() > 0.2,
        created_at: seededIso(rng),
      });
    } else if (safePreset === 'orders') {
      const qty = randInt(rng, 1, 8);
      const unit = Math.round((randInt(rng, 1500, 49900)) / 100 * 100) / 100;
      rows.push({
        order_id: `ORD-${String(10000 + i)}`,
        customer_id: seededUuid(rng),
        item: pick(rng, PRODUCTS),
        quantity: qty,
        total_usd: Math.round(qty * unit * 100) / 100,
        status: pick(rng, ORDER_STATUS),
        created_at: seededIso(rng),
      });
    } else if (safePreset === 'events') {
      rows.push({
        event_id: seededUuid(rng),
        type: pick(rng, EVENT_TYPES),
        severity: pick(rng, ['info', 'info', 'warn', 'error']),
        latency_ms: randInt(rng, 4, 980),
        region: pick(rng, ['us-east', 'eu-west', 'ap-east', 'local']),
        occurred_at: seededIso(rng),
      });
    } else {
      rows.push({
        sku: `SKU-${String(1000 + i)}`,
        title: `${pick(rng, PRODUCTS)} v${randInt(rng, 1, 5)}`,
        category: pick(rng, CATEGORIES),
        price_usd: Math.round(randInt(rng, 1900, 89900)) / 100,
        in_stock: randInt(rng, 0, 250),
        updated_at: seededIso(rng),
      });
    }
  }
  return { preset: safePreset, seed: Number(seed) || 42, count: rows.length, rows };
}

function escapeCsvCell(val) {
  const s = val === null || val === undefined ? '' : String(val);
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function rowsToCsv(rows) {
  if (!rows.length) return '';
  const cols = Object.keys(rows[0]);
  const lines = [cols.map(escapeCsvCell).join(',')];
  for (const r of rows) {
    lines.push(cols.map((c) => escapeCsvCell(r[c])).join(','));
  }
  return lines.join('\n');
}

function sqlLiteral(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : 'NULL';
  if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE';
  return `'${String(val).replace(/'/g, "''")}'`;
}

export function rowsToSql(rows, tableName = 'mock_data') {
  if (!rows.length) return '';
  const safeTable = String(tableName || 'mock_data').replace(/[^a-zA-Z0-9_]/g, '_') || 'mock_data';
  const cols = Object.keys(rows[0]);
  const colList = cols.join(', ');
  return rows
    .map((r) => `INSERT INTO ${safeTable} (${colList}) VALUES (${cols.map((c) => sqlLiteral(r[c])).join(', ')});`)
    .join('\n');
}

export function formatMockOutput({ preset = 'users', count = 5, seed = 42, format = 'json', table } = {}) {
  const data = generateMockRows({ preset, count, seed });
  let output;
  if (format === 'csv') output = rowsToCsv(data.rows);
  else if (format === 'sql') output = rowsToSql(data.rows, table || data.preset);
  else output = JSON.stringify(data.rows, null, 2);
  return { ...data, format, output };
}

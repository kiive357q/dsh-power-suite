// src/mock-core.mjs
var FIRST_NAMES = ["Aiden", "Bella", "Caleb", "Diana", "Ethan", "Fiona", "Gavin", "Hana", "Ivan", "Juno", "Kai", "Luna", "Milo", "Nora", "Owen", "Pia"];
var LAST_NAMES = ["Chen", "Patel", "Silva", "Kim", "Novak", "Sato", "Vance", "Meyer", "Lin", "Park", "Rossi", "Diaz", "Bauer", "Ng", "Kowalski", "Reed"];
var DOMAINS = ["example.com", "acme.test", "devmail.local", "sandbox.org"];
var ROLES = ["admin", "editor", "viewer", "analyst", "operator"];
var COUNTRIES = ["US", "CN", "JP", "DE", "GB", "SG", "CA", "FR"];
var ORDER_STATUS = ["pending", "paid", "shipped", "delivered", "refunded"];
var EVENT_TYPES = ["auth.login", "api.call", "job.complete", "cache.miss", "quota.warn", "billing.sync"];
var PRODUCTS = ["Sensor Hub", "Edge Node", "Vector Index", "Thermal Probe", "Flow Meter", "Gateway Pro", "Rack Switch", "SSD Array"];
var CATEGORIES = ["hardware", "cloud", "telemetry", "storage", "networking"];
var PRESET_NAMES = ["users", "orders", "events", "products"];
function mulberry32(seedInput) {
  let a = Number(seedInput) >>> 0 || 42;
  return () => {
    a |= 0;
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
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
  const seg = (n) => Array.from({ length: n }, hex).join("");
  return `${seg(8)}-${seg(4)}-4${seg(3)}-${["8", "9", "a", "b"][Math.floor(rng() * 4)]}${seg(3)}-${seg(12)}`;
}
function seededIso(rng) {
  const baseMs = Date.UTC(2026, 0, 1, 0, 0, 0);
  const offsetSec = randInt(rng, 0, 31536e3);
  return new Date(baseMs + offsetSec * 1e3).toISOString();
}
function generateMockRows({ preset = "users", count = 5, seed = 42 } = {}) {
  const safePreset = PRESET_NAMES.includes(preset) ? preset : "users";
  const safeCount = Math.max(1, Math.min(200, Math.floor(Number(count) || 5)));
  const rng = mulberry32(seed);
  const rows = [];
  for (let i = 1; i <= safeCount; i++) {
    if (safePreset === "users") {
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
        created_at: seededIso(rng)
      });
    } else if (safePreset === "orders") {
      const qty = randInt(rng, 1, 8);
      const unit = Math.round(randInt(rng, 1500, 49900) / 100 * 100) / 100;
      rows.push({
        order_id: `ORD-${String(1e4 + i)}`,
        customer_id: seededUuid(rng),
        item: pick(rng, PRODUCTS),
        quantity: qty,
        total_usd: Math.round(qty * unit * 100) / 100,
        status: pick(rng, ORDER_STATUS),
        created_at: seededIso(rng)
      });
    } else if (safePreset === "events") {
      rows.push({
        event_id: seededUuid(rng),
        type: pick(rng, EVENT_TYPES),
        severity: pick(rng, ["info", "info", "warn", "error"]),
        latency_ms: randInt(rng, 4, 980),
        region: pick(rng, ["us-east", "eu-west", "ap-east", "local"]),
        occurred_at: seededIso(rng)
      });
    } else {
      rows.push({
        sku: `SKU-${String(1e3 + i)}`,
        title: `${pick(rng, PRODUCTS)} v${randInt(rng, 1, 5)}`,
        category: pick(rng, CATEGORIES),
        price_usd: Math.round(randInt(rng, 1900, 89900)) / 100,
        in_stock: randInt(rng, 0, 250),
        updated_at: seededIso(rng)
      });
    }
  }
  return { preset: safePreset, seed: Number(seed) || 42, count: rows.length, rows };
}
function escapeCsvCell(val) {
  const s = val === null || val === void 0 ? "" : String(val);
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}
function rowsToCsv(rows) {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0]);
  const lines = [cols.map(escapeCsvCell).join(",")];
  for (const r of rows) {
    lines.push(cols.map((c) => escapeCsvCell(r[c])).join(","));
  }
  return lines.join("\n");
}
function sqlLiteral(val) {
  if (val === null || val === void 0) return "NULL";
  if (typeof val === "number") return Number.isFinite(val) ? String(val) : "NULL";
  if (typeof val === "boolean") return val ? "TRUE" : "FALSE";
  return `'${String(val).replace(/'/g, "''")}'`;
}
function rowsToSql(rows, tableName = "mock_data") {
  if (!rows.length) return "";
  const safeTable = String(tableName || "mock_data").replace(/[^a-zA-Z0-9_]/g, "_") || "mock_data";
  const cols = Object.keys(rows[0]);
  const colList = cols.join(", ");
  return rows.map((r) => `INSERT INTO ${safeTable} (${colList}) VALUES (${cols.map((c) => sqlLiteral(r[c])).join(", ")});`).join("\n");
}
function formatMockOutput({ preset = "users", count = 5, seed = 42, format = "json", table } = {}) {
  const data = generateMockRows({ preset, count, seed });
  let output;
  if (format === "csv") output = rowsToCsv(data.rows);
  else if (format === "sql") output = rowsToSql(data.rows, table || data.preset);
  else output = JSON.stringify(data.rows, null, 2);
  return { ...data, format, output };
}

// src/index.mjs
var name = "mock-data-gen";
var inject = ["webServer"];
function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store"
  });
  res.end(body);
}
async function readJsonBody(req, maxBytes = 64 * 1024) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) {
      const err = new Error("Payload too large");
      err.status = 413;
      throw err;
    }
    chunks.push(chunk);
  }
  if (!size) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
function parseCmdArgs(raw) {
  const parts = String(raw ?? "").trim().split(/\s+/).filter(Boolean);
  let preset = "users";
  let count = 5;
  let seed = 42;
  if (parts[0] && PRESET_NAMES.includes(parts[0])) {
    preset = parts[0];
    if (parts[1]) count = Number(parts[1]) || 5;
    if (parts[2]) seed = Number(parts[2]) || 42;
  } else if (parts[0] && !Number.isNaN(Number(parts[0]))) {
    count = Number(parts[0]) || 5;
    if (parts[1]) seed = Number(parts[1]) || 42;
  }
  return { preset, count, seed };
}
async function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: "prefix",
    path: "/mock-data-api",
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, "http://127.0.0.1").pathname.slice("/mock-data-api".length) || "/";
        if (req.method === "POST" && sub === "/generate") {
          const body = await readJsonBody(req);
          const result = formatMockOutput(body);
          sendJson(res, 200, { ok: true, ...result });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "mock-data-gen: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    const registerFormatCmd = (cmdName, format, desc) => {
      cmdCtx.effect(() => commands.register({
        name: cmdName,
        description: desc,
        input: "[preset=users|orders|events|products] [count=5] [seed=42]",
        handler: async (inv) => {
          const args = parseCmdArgs(inv?.rawInput);
          const res = formatMockOutput({ ...args, format });
          return {
            kind: "success",
            text: `Generated ${res.count} ${res.preset} row(s) [seed=${res.seed}, ${format.toUpperCase()}]:
${res.output.slice(0, 3200)}`
          };
        }
      }), `mock-data-gen: /${cmdName}`);
    };
    registerFormatCmd("mock-json", "json", "Generate deterministic seeded mock JSON rows offline (zero tokens)");
    registerFormatCmd("mock-csv", "csv", "Generate deterministic seeded RFC 4180 CSV rows offline (zero tokens)");
    registerFormatCmd("mock-sql", "sql", "Generate deterministic seeded SQL INSERT statements offline (zero tokens)");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

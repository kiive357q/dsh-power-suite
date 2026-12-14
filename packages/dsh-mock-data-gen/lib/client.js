window.__ModuleLoader__.load({id:"dsh-mock-data-gen",factory:(require)=>{var module={exports:{}};var exports=module.exports;
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client.jsx
var client_exports = {};
__export(client_exports, {
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(client_exports);
var import_react = __toESM(require("react"), 1);
var import_react_dom = require("react-dom");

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

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-mock-data-gen";
var TAB_KIND = "mock-data-gen";
var inject = ["slots"];
function makeStore() {
  let open = false;
  const ls = /* @__PURE__ */ new Set();
  return {
    getSnapshot: () => open,
    subscribe: (fn) => {
      ls.add(fn);
      return () => ls.delete(fn);
    },
    toggle: () => {
      open = !open;
      ls.forEach((fn) => fn());
    },
    close: () => {
      open = false;
      ls.forEach((fn) => fn());
    }
  };
}
function DiceIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "3", y: "3", width: "18", height: "18", rx: "3" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "8.5", cy: "8.5", r: "1.2", fill: "currentColor" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "15.5", cy: "8.5", r: "1.2", fill: "currentColor" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "12", cy: "12", r: "1.2", fill: "currentColor" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "8.5", cy: "15.5", r: "1.2", fill: "currentColor" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "15.5", cy: "15.5", r: "1.2", fill: "currentColor" })
  ] });
}
function MockDataPanel({ onClose }) {
  const [preset, setPreset] = (0, import_react.useState)("users");
  const [count, setCount] = (0, import_react.useState)(5);
  const [seed, setSeed] = (0, import_react.useState)(42);
  const [format, setFormat] = (0, import_react.useState)("json");
  const [notice, setNotice] = (0, import_react.useState)("");
  const result = (0, import_react.useMemo)(
    () => formatMockOutput({ preset, count, seed, format }),
    [preset, count, seed, format]
  );
  const copyOut = async () => {
    try {
      await navigator.clipboard.writeText(result.output);
      setNotice(`Copied ${result.count} ${result.preset} row(s) as ${format.toUpperCase()}.`);
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mock-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mock-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Mock Data Generator" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mock-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", { type: "button", className: "mock-primary", onClick: copyOut, children: [
          "Copy ",
          format.toUpperCase()
        ] }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mock-controls", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { children: [
        "Schema",
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", { value: preset, onChange: (e) => setPreset(e.target.value), children: PRESET_NAMES.map((p) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: p, children: p }, p)) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { children: [
        "Rows",
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "number", min: 1, max: 200, value: count, onChange: (e) => setCount(Number(e.target.value) || 1) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { children: [
        "Seed",
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "number", value: seed, onChange: (e) => setSeed(Number(e.target.value) || 1) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: () => setSeed(Math.floor(Math.random() * 99999) + 1), children: "Roll Seed" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mock-row", children: [
      ["json", "csv", "sql"].map((f) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: format === f ? "mock-primary" : "", onClick: () => setFormat(f), children: f.toUpperCase() }, f)),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "mock-meta", children: [
        "Deterministic Mulberry32 \xB7 ",
        result.count,
        " rows"
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "mock-pre", children: result.output }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "mock-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "mock-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "mock-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MockDataPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "mock-tbtn", title: "Deterministic Mock Data Generator (JSON/CSV/SQL)", "aria-label": "Mock Data", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DiceIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".mock-tbtn {\n  display: inline-flex; align-items: center; justify-content: center;\n  width: 28px; height: 28px; border: 0; border-radius: 6px;\n  background: transparent; color: inherit; cursor: pointer;\n}\n.mock-tbtn:hover { background: rgba(128,128,128,.16); }\n.mock-mask {\n  position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;\n  background: rgba(10,12,18,.56); backdrop-filter: blur(2px);\n}\n.mock-modal {\n  width: min(760px, 94vw); max-height: 86vh; overflow: auto; border-radius: 12px;\n  background: var(--bg-primary, #14171f); color: var(--text-primary, #e7eaf0);\n  border: 1px solid rgba(148,163,184,.25); padding: 14px;\n}\n.mock-panel { display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; }\n.mock-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }\n.mock-row { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }\n.mock-controls { display: flex; align-items: flex-end; flex-wrap: wrap; gap: 8px; }\n.mock-controls label { display: flex; flex-direction: column; gap: 3px; font-size: 11px; opacity: .9; }\n.mock-controls select, .mock-controls input {\n  padding: 4px 7px; border-radius: 6px; border: 1px solid rgba(148,163,184,.3);\n  background: rgba(15,23,42,.45); color: inherit; font-size: 12px; width: 100px;\n}\n.mock-panel button {\n  border: 1px solid rgba(148,163,184,.3); border-radius: 6px; padding: 4px 10px;\n  background: rgba(148,163,184,.12); color: inherit; cursor: pointer; font-size: 12px;\n}\n.mock-panel button.mock-primary { background: #2563eb; border-color: #2563eb; color: #fff; }\n.mock-meta { font-size: 11px; opacity: .75; margin-left: auto; }\n.mock-pre {\n  margin: 0; padding: 10px; border-radius: 8px; max-height: 340px; overflow: auto;\n  background: rgba(15,23,42,.5); border: 1px solid rgba(148,163,184,.2);\n  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.5px;\n  white-space: pre-wrap; word-break: break-word;\n}\n.mock-notice { font-size: 11.5px; color: #38bdf8; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "mock-data-gen: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "Mock Data",
      guide: [{ id: "mock-data-gen", order: 48, title: () => "Mock Data Generator", description: () => "Seeded deterministic JSON, CSV & SQL INSERT dataset builder", icon: DiceIcon }]
    });
  }, "mock-data-gen: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MockDataPanel, {})
  )), "mock-data-gen: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "mock-data-gen-modal", order: 70, inject: () => ({ store }) },
    ModalHost
  )), "mock-data-gen: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "mock-data-gen-trigger", order: 53, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "mock-data-gen: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

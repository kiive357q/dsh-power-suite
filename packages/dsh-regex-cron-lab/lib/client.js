window.__ModuleLoader__.load({id:"dsh-regex-cron-lab",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/lab-core.mjs
var REGEX_PRESETS = Object.freeze([
  { id: "email", name: "Email", pattern: "([a-zA-Z0-9._%+-]+)@([a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})", flags: "g" },
  { id: "semver", name: "SemVer", pattern: "v?(\\d+)\\.(\\d+)\\.(\\d+)(?:-([0-9A-Za-z.-]+))?", flags: "g" },
  { id: "iso-date", name: "ISO-8601 Date", pattern: "(\\d{4})-(\\d{2})-(\\d{2})(?:T(\\d{2}):(\\d{2}):(\\d{2}))?", flags: "g" },
  { id: "ipv4", name: "IPv4", pattern: "\\b(?:(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\b", flags: "g" },
  { id: "uuid", name: "UUID v4", pattern: "[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}", flags: "gi" },
  { id: "md-link", name: "Markdown Link", pattern: "\\[([^\\]]+)\\]\\((https?:\\/\\/[^)\\s]+)\\)", flags: "g" }
]);
function runRegexTest(pattern, flags = "g", sample = "", replacement = null) {
  if (!pattern || String(pattern).length > 500) {
    return { ok: false, error: "Pattern must be between 1 and 500 characters." };
  }
  const cleanFlags = [...new Set(String(flags || "").replace(/[^gimsuyd]/g, ""))].join("");
  let re;
  try {
    re = new RegExp(pattern, cleanFlags.includes("g") ? cleanFlags : `${cleanFlags}g`);
  } catch (err) {
    return { ok: false, error: err.message };
  }
  const input = String(sample || "").slice(0, 5e4);
  const matches = [];
  let m;
  let guard = 0;
  while ((m = re.exec(input)) !== null && guard < 200) {
    guard += 1;
    matches.push({
      index: m.index,
      match: m[0],
      groups: m.slice(1),
      named: m.groups ? { ...m.groups } : null
    });
    if (m[0] === "") re.lastIndex += 1;
  }
  let replaced = null;
  if (typeof replacement === "string") {
    try {
      const repRe = new RegExp(pattern, cleanFlags);
      replaced = input.replace(repRe, replacement);
    } catch {
    }
  }
  return { ok: true, count: matches.length, truncated: guard >= 200, matches, replaced };
}
function parseCronField(field, min, max, isDow = false) {
  const allowed = /* @__PURE__ */ new Set();
  const parts = String(field || "").trim().split(",");
  if (!parts.length) throw new Error("Empty cron field");
  for (const part of parts) {
    const [rangePart, stepPart] = part.split("/");
    const step = stepPart !== void 0 ? Number(stepPart) : 1;
    if (!Number.isInteger(step) || step < 1) throw new Error(`Invalid step in "${part}"`);
    let start = min;
    let end = max;
    if (rangePart === "*") {
      start = min;
      end = max;
    } else if (rangePart.includes("-")) {
      const [a, b] = rangePart.split("-").map(Number);
      if (!Number.isInteger(a) || !Number.isInteger(b)) throw new Error(`Invalid range "${part}"`);
      start = a;
      end = b;
    } else {
      const val = Number(rangePart);
      if (!Number.isInteger(val)) throw new Error(`Invalid value "${part}"`);
      start = val;
      end = stepPart !== void 0 ? max : val;
    }
    if (isDow) {
      if (start === 7) start = 0;
      if (end === 7) end = 7;
    }
    if (start < min || end > (isDow ? 7 : max) || start > end) {
      throw new Error(`Value out of range [${min}-${max}] in "${part}"`);
    }
    for (let v = start; v <= end; v += step) {
      allowed.add(isDow && v === 7 ? 0 : v);
    }
  }
  return allowed;
}
function describeCron(expr) {
  const parts = String(expr || "").trim().split(/\s+/);
  if (parts.length !== 5) throw new Error("Cron expression must have exactly 5 fields: min hour dom month dow");
  const [min, hour, dom, mon, dow] = parts;
  if (expr.trim() === "* * * * *") return "Every minute";
  const bits = [];
  if (min.startsWith("*/")) bits.push(`every ${min.slice(2)} minutes`);
  else if (min === "*") bits.push("every minute");
  else bits.push(`at minute ${min}`);
  if (hour.startsWith("*/")) bits.push(`every ${hour.slice(2)} hours`);
  else if (hour !== "*") bits.push(`past hour ${hour}`);
  if (dom !== "*") bits.push(`on day-of-month ${dom}`);
  if (mon !== "*") bits.push(`in month ${mon}`);
  if (dow !== "*") bits.push(`on weekday ${dow} (0=Sun)`);
  return bits.join(", ");
}
function evaluateCron(expr, { count = 10, fromDate = /* @__PURE__ */ new Date() } = {}) {
  const parts = String(expr || "").trim().split(/\s+/);
  if (parts.length !== 5) return { ok: false, error: "Expected 5-field cron: <min> <hour> <dom> <month> <dow>" };
  try {
    const mins = parseCronField(parts[0], 0, 59);
    const hours = parseCronField(parts[1], 0, 23);
    const doms = parseCronField(parts[2], 1, 31);
    const months = parseCronField(parts[3], 1, 12);
    const dows = parseCronField(parts[4], 0, 6, true);
    const domWild = parts[2] === "*";
    const dowWild = parts[4] === "*";
    const cap = Math.max(1, Math.min(25, Number(count) || 10));
    const cursor = new Date(fromDate.getTime());
    cursor.setUTCSeconds(0, 0);
    cursor.setUTCMinutes(cursor.getUTCMinutes() + 1);
    const runs = [];
    const maxIter = 527040;
    for (let i = 0; i < maxIter && runs.length < cap; i += 1) {
      const m = cursor.getUTCMonth() + 1;
      if (!months.has(m)) {
        cursor.setUTCMonth(cursor.getUTCMonth() + 1, 1);
        cursor.setUTCHours(0, 0, 0, 0);
        continue;
      }
      const domMatch = doms.has(cursor.getUTCDate());
      const dowMatch = dows.has(cursor.getUTCDay());
      const dayOk = domWild && dowWild ? true : domWild ? dowMatch : dowWild ? domMatch : domMatch || dowMatch;
      if (!dayOk) {
        cursor.setUTCDate(cursor.getUTCDate() + 1);
        cursor.setUTCHours(0, 0, 0, 0);
        continue;
      }
      if (!hours.has(cursor.getUTCHours())) {
        cursor.setUTCHours(cursor.getUTCHours() + 1, 0, 0, 0);
        continue;
      }
      if (mins.has(cursor.getUTCMinutes())) {
        runs.push(cursor.toISOString());
      }
      cursor.setUTCMinutes(cursor.getUTCMinutes() + 1);
    }
    return { ok: true, expression: parts.join(" "), description: describeCron(parts.join(" ")), nextRuns: runs };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}
function decodeBase64Url(segment) {
  const padded = String(segment || "").replace(/-/g, "+").replace(/_/g, "/") + "===".slice((String(segment || "").length + 3) % 4);
  if (typeof Buffer !== "undefined") return Buffer.from(padded, "base64").toString("utf8");
  const bin = atob(padded);
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}
function decodeJwtOffline(token, nowSec = Math.floor(Date.now() / 1e3)) {
  const raw = String(token || "").trim().replace(/^Bearer\s+/i, "");
  const parts = raw.split(".");
  if (parts.length !== 3) return { ok: false, error: "JWT must have 3 dot-separated segments (header.payload.signature)." };
  try {
    const header = JSON.parse(decodeBase64Url(parts[0]));
    const payload = JSON.parse(decodeBase64Url(parts[1]));
    const expired = typeof payload.exp === "number" ? payload.exp < nowSec : null;
    const expiresAt = typeof payload.exp === "number" ? new Date(payload.exp * 1e3).toISOString() : null;
    const issuedAt = typeof payload.iat === "number" ? new Date(payload.iat * 1e3).toISOString() : null;
    return { ok: true, header, payload, expired, expiresAt, issuedAt, signaturePresent: parts[2].length > 0 };
  } catch (err) {
    return { ok: false, error: `Invalid JWT encoding: ${err.message}` };
  }
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-regex-cron-lab";
var TAB_KIND = "regex-cron-lab";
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
function LabIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polyline", { points: "16 18 22 12 16 6" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polyline", { points: "8 6 2 12 8 18" })
  ] });
}
function LabPanel({ onClose }) {
  const [tab, setTab] = (0, import_react.useState)("regex");
  const [pattern, setPattern] = (0, import_react.useState)(REGEX_PRESETS[1].pattern);
  const [flags, setFlags] = (0, import_react.useState)("g");
  const [sample, setSample] = (0, import_react.useState)("Released v0.5.0 and v1.2.3-rc.1 today.");
  const [replaceWith, setReplaceWith] = (0, import_react.useState)("");
  const [cronExpr, setCronExpr] = (0, import_react.useState)("*/15 9-18 * * 1-5");
  const [jwtInput, setJwtInput] = (0, import_react.useState)("");
  const [epochInput, setEpochInput] = (0, import_react.useState)(String(Math.floor(Date.now() / 1e3)));
  const [b64Input, setB64Input] = (0, import_react.useState)("");
  const [b64Out, setB64Out] = (0, import_react.useState)("");
  const regexRes = runRegexTest(pattern, flags, sample, replaceWith || null);
  const cronRes = evaluateCron(cronExpr, { count: 8 });
  const jwtRes = jwtInput.trim() ? decodeJwtOffline(jwtInput) : null;
  const epochNum = Number(epochInput);
  const epochDate = Number.isFinite(epochNum) && epochInput.trim() ? new Date(epochNum > 1e12 ? epochNum : epochNum * 1e3).toISOString() : "Invalid timestamp";
  const encodeB64 = () => {
    try {
      setB64Out(btoa(unescape(encodeURIComponent(b64Input))));
    } catch (e) {
      setB64Out(`Error: ${e.message}`);
    }
  };
  const decodeB64 = () => {
    try {
      setB64Out(decodeURIComponent(escape(atob(b64Input.trim()))));
    } catch (e) {
      setB64Out(`Error: ${e.message}`);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rcl-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rcl-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Regex & Cron Lab (Offline)" }),
      onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rcl-tabs", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", "aria-pressed": tab === "regex", onClick: () => setTab("regex"), children: "Regex" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", "aria-pressed": tab === "cron", onClick: () => setTab("cron"), children: "Cron" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", "aria-pressed": tab === "jwt", onClick: () => setTab("jwt"), children: "JWT" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", "aria-pressed": tab === "codec", onClick: () => setTab("codec"), children: "Epoch/B64" })
    ] }),
    tab === "regex" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rcl-stack", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "rcl-chips", children: REGEX_PRESETS.map((p) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: () => {
        setPattern(p.pattern);
        setFlags(p.flags);
      }, children: p.name }, p.id)) }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rcl-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "rcl-grow", value: pattern, onChange: (e) => setPattern(e.target.value), placeholder: "Regex pattern" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { style: { width: 52 }, value: flags, onChange: (e) => setFlags(e.target.value), placeholder: "gim" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 3, value: sample, onChange: (e) => setSample(e.target.value), placeholder: "Test string..." }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { value: replaceWith, onChange: (e) => setReplaceWith(e.target.value), placeholder: "Optional replacement ($1, $2...)" }),
      !regexRes.ok ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "rcl-err", children: regexRes.error }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rcl-box", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: regexRes.count }),
          " match(es)"
        ] }),
        regexRes.matches.slice(0, 12).map((m, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rcl-match", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("code", { children: [
            "@",
            m.index
          ] }),
          " ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: m.match }),
          " ",
          m.groups.length ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", { children: JSON.stringify(m.groups) }) : null
        ] }, i)),
        regexRes.replaced !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "rcl-pre", children: regexRes.replaced })
      ] })
    ] }),
    tab === "cron" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rcl-stack", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { value: cronExpr, onChange: (e) => setCronExpr(e.target.value), placeholder: "*/15 9-18 * * 1-5" }),
      !cronRes.ok ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "rcl-err", children: cronRes.error }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rcl-box", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: cronRes.description }) }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "rcl-muted", children: "Next 8 runs (UTC):" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "rcl-pre", children: cronRes.nextRuns.join("\n") })
      ] })
    ] }),
    tab === "jwt" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rcl-stack", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 3, value: jwtInput, onChange: (e) => setJwtInput(e.target.value), placeholder: "Paste JWT (decoded 100% locally in browser)..." }),
      jwtRes && (!jwtRes.ok ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "rcl-err", children: jwtRes.error }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rcl-box", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
          "Status: ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: jwtRes.expired === null ? "No exp" : jwtRes.expired ? "EXPIRED" : "ACTIVE" }),
          " ",
          jwtRes.expiresAt ? `(${jwtRes.expiresAt})` : ""
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "rcl-pre", children: JSON.stringify({ header: jwtRes.header, payload: jwtRes.payload }, null, 2) })
      ] }))
    ] }),
    tab === "codec" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rcl-stack", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rcl-box", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", { className: "rcl-muted", children: "Unix Epoch (sec or ms) \u2192 ISO-8601 UTC" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rcl-row", style: { marginTop: 4 }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "rcl-grow", value: epochInput, onChange: (e) => setEpochInput(e.target.value) }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: () => setEpochInput(String(Math.floor(Date.now() / 1e3))), children: "Now" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { style: { marginTop: 6 }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: epochDate }) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rcl-box", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", { className: "rcl-muted", children: "Base64 UTF-8 Codec" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 2, value: b64Input, onChange: (e) => setB64Input(e.target.value), placeholder: "Input text or Base64...", style: { marginTop: 4 } }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rcl-row", style: { marginTop: 4 }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: encodeB64, children: "Encode" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: decodeB64, children: "Decode" })
        ] }),
        b64Out && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "rcl-pre", style: { marginTop: 6 }, children: b64Out })
      ] })
    ] })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "rcl-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "rcl-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LabPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "rcl-tbtn", title: "Regex, Cron & JWT Lab", "aria-label": "Regex Cron Lab", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LabIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = '.rcl-panel { padding:12px; color:#e6edf8; font:12px/1.5 system-ui,-apple-system,sans-serif; }\n.rcl-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }\n.rcl-row { display:flex; align-items:center; gap:6px; }\n.rcl-grow { flex:1; min-width:0; }\n.rcl-tabs { display:grid; grid-template-columns:repeat(4,1fr); gap:5px; margin-bottom:10px; }\n.rcl-panel input, .rcl-panel textarea { background:#0e1524; color:#e6edf8; border:1px solid #ffffff28; border-radius:6px; padding:5px 8px; font:inherit; box-sizing:border-box; font-family:ui-monospace,Consolas,monospace; font-size:11px; }\n.rcl-panel textarea { width:100%; }\n.rcl-panel button { padding:4px 8px; border-radius:6px; border:1px solid #ffffff24; background:#192338; color:#e6edf8; cursor:pointer; font-size:11px; }\n.rcl-tabs button[aria-pressed="true"] { background:#2563eb33; border-color:#60a5fa; color:#bfdbfe; }\n.rcl-stack { display:flex; flex-direction:column; gap:8px; }\n.rcl-chips { display:flex; flex-wrap:wrap; gap:4px; }\n.rcl-box { padding:8px 10px; border-radius:8px; border:1px solid #ffffff1a; background:#11192a; }\n.rcl-match { font-size:11px; margin-top:3px; }\n.rcl-match small { color:#93c5fd; }\n.rcl-err { padding:7px 9px; border-radius:6px; background:#3b1820; color:#fecaca; }\n.rcl-pre { background:#0a0f1a; border:1px solid #ffffff1a; border-radius:6px; padding:7px; margin:6px 0 0; white-space:pre-wrap; max-height:180px; overflow:auto; font-size:11px; }\n.rcl-muted { color:#93a6c8; font-size:11px; }\n.rcl-mask { position:fixed; inset:0; z-index:9998; background:#00000070; display:grid; place-items:center; padding:16px; }\n.rcl-modal { width:min(560px,100%); background:#0f1624; border:1px solid #2b3a59; border-radius:12px; box-shadow:0 16px 48px #000a; }\n.rcl-tbtn { width:28px; height:28px; display:inline-grid; place-items:center; border:0; border-radius:6px; background:transparent; color:inherit; cursor:pointer; }\n.rcl-tbtn:hover { background:#ffffff14; }\n';
    document.head.appendChild(style);
    return () => style.remove();
  }, "regex-cron-lab: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "Dev Lab",
      guide: [{ id: "regex-cron-lab", order: 23, title: () => "Regex & Cron Lab", description: () => "Offline Regex, Cron, JWT, Epoch & Base64 Swiss-Army toolkit", icon: LabIcon }]
    });
  }, "regex-cron-lab: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LabPanel, {})
  )), "regex-cron-lab: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "regex-cron-lab-modal", order: 45, inject: () => ({ store }) },
    ModalHost
  )), "regex-cron-lab: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "regex-cron-lab-trigger", order: 78, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "regex-cron-lab: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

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

// src/index.mjs
var name = "regex-cron-lab";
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
async function readJsonBody(req, maxBytes = 128 * 1024) {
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
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    const err = new Error("Invalid JSON");
    err.status = 400;
    throw err;
  }
}
async function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: "prefix",
    path: "/dev-lab-api",
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, "http://127.0.0.1").pathname.slice("/dev-lab-api".length) || "/";
        if (req.method === "POST" && sub === "/cron") {
          const body = await readJsonBody(req);
          sendJson(res, 200, evaluateCron(body.expr, { count: body.count }));
          return;
        }
        if (req.method === "POST" && sub === "/regex") {
          const body = await readJsonBody(req);
          sendJson(res, 200, runRegexTest(body.pattern, body.flags, body.sample, body.replacement));
          return;
        }
        if (req.method === "POST" && sub === "/jwt") {
          const body = await readJsonBody(req);
          sendJson(res, 200, decodeJwtOffline(body.token));
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "regex-cron-lab: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "cron",
      description: "Explain a 5-field cron expression & show next 5 run times (zero tokens)",
      input: "<min hour dom month dow>",
      handler: async (inv) => {
        const expr = String(inv?.rawInput ?? "").trim();
        if (!expr) return { kind: "error", text: "Usage: /cron */15 9-18 * * 1-5" };
        const res = evaluateCron(expr, { count: 5 });
        if (!res.ok) return { kind: "error", text: `Cron error: ${res.error}` };
        return {
          kind: "success",
          text: `Cron \`${res.expression}\` \u2014 ${res.description}
Next 5 runs (UTC):
${res.nextRuns.map((t) => `\u2022 ${t}`).join("\n")}`
        };
      }
    }), "regex-cron-lab: /cron");
    cmdCtx.effect(() => commands.register({
      name: "regex",
      description: "Test a regex locally: /regex <pattern> :: <sample text> (zero tokens)",
      input: "<pattern> :: <sample>",
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? "").trim();
        const m = /^([\s\S]+?)\s*::\s*([\s\S]+)$/.exec(raw);
        if (!m) return { kind: "error", text: "Usage: /regex (\\d+) :: Order 42 and 99" };
        const res = runRegexTest(m[1].trim(), "g", m[2]);
        if (!res.ok) return { kind: "error", text: `Regex error: ${res.error}` };
        if (!res.count) return { kind: "success", text: "0 matches." };
        const lines = res.matches.slice(0, 15).map((x, i) => `${i + 1}. @${x.index} "${x.match}"${x.groups.length ? ` groups=${JSON.stringify(x.groups)}` : ""}`);
        return { kind: "success", text: `Found ${res.count} match(es):
${lines.join("\n")}` };
      }
    }), "regex-cron-lab: /regex");
    cmdCtx.effect(() => commands.register({
      name: "jwt",
      description: "Decode a JWT header & payload 100% offline (zero network, zero LLM tokens)",
      input: "<jwt-token>",
      handler: async (inv) => {
        const token = String(inv?.rawInput ?? "").trim();
        if (!token) return { kind: "error", text: "Usage: /jwt <header.payload.signature>" };
        const res = decodeJwtOffline(token);
        if (!res.ok) return { kind: "error", text: res.error };
        const status = res.expired === null ? "no exp" : res.expired ? `EXPIRED (${res.expiresAt})` : `VALID until ${res.expiresAt}`;
        return {
          kind: "success",
          text: `JWT (${status})
Header: ${JSON.stringify(res.header)}
Payload: ${JSON.stringify(res.payload, null, 2)}`
        };
      }
    }), "regex-cron-lab: /jwt");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

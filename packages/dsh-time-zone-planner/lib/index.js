// src/tz-core.mjs
var DEFAULT_ZONES = [
  "UTC",
  "Asia/Shanghai",
  "Asia/Tokyo",
  "Europe/London",
  "Europe/Berlin",
  "America/New_York",
  "America/Los_Angeles"
];
var ALL_ZONES = [
  ...DEFAULT_ZONES,
  "Asia/Singapore",
  "Asia/Kolkata",
  "Australia/Sydney",
  "America/Chicago",
  "America/Sao_Paulo"
];
function parseFlexibleTime(input) {
  const raw = String(input ?? "").trim();
  if (!raw || raw.toLowerCase() === "now") return /* @__PURE__ */ new Date();
  if (/^-?\d{10}$/.test(raw)) return new Date(Number(raw) * 1e3);
  if (/^-?\d{13}$/.test(raw)) return new Date(Number(raw));
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) throw new Error(`Unrecognized date/epoch: "${raw}"`);
  return d;
}
function getZoneHour(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    hour: "2-digit"
  }).formatToParts(date);
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  return h === 24 ? 0 : h;
}
function classifyHour(h) {
  if (h >= 9 && h < 18) return "work";
  if (h >= 7 && h < 22) return "awake";
  return "night";
}
function formatAcrossZones(dateInput, zones = DEFAULT_ZONES) {
  const d = dateInput instanceof Date ? dateInput : parseFlexibleTime(dateInput);
  const rows = [];
  for (const zone of zones) {
    try {
      const localTime = new Intl.DateTimeFormat("sv-SE", {
        timeZone: zone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false
      }).format(d);
      const weekday = new Intl.DateTimeFormat("en-US", { timeZone: zone, weekday: "short" }).format(d);
      const localHour = getZoneHour(d, zone);
      rows.push({ zone, localTime, weekday, localHour, status: classifyHour(localHour) });
    } catch {
      rows.push({ zone, error: `Invalid IANA timezone: ${zone}` });
    }
  }
  return {
    iso: d.toISOString(),
    rfc2822: d.toUTCString(),
    epochSec: Math.floor(d.getTime() / 1e3),
    epochMs: d.getTime(),
    rows
  };
}
function computeOverlapSlots(zones = ["Asia/Shanghai", "Europe/London", "America/New_York"], refDate = /* @__PURE__ */ new Date()) {
  const validZones = zones.filter((z) => {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: z });
      return true;
    } catch {
      return false;
    }
  });
  const baseDay = Date.UTC(refDate.getUTCFullYear(), refDate.getUTCMonth(), refDate.getUTCDate(), 0, 0, 0);
  const slots = [];
  for (let utcHour = 0; utcHour < 24; utcHour++) {
    const dt = new Date(baseDay + utcHour * 36e5);
    const perZone = validZones.map((zone) => {
      const hour = getZoneHour(dt, zone);
      return { zone, hour, status: classifyHour(hour) };
    });
    const allWork = perZone.length > 0 && perZone.every((z) => z.status === "work");
    const allAwake = perZone.length > 0 && perZone.every((z) => z.status !== "night");
    slots.push({ utcHour, label: `${String(utcHour).padStart(2, "0")}:00 UTC`, perZone, allWork, allAwake });
  }
  return {
    zones: validZones,
    slots,
    workOverlapHours: slots.filter((s) => s.allWork).map((s) => s.label),
    awakeOverlapHours: slots.filter((s) => s.allAwake).map((s) => s.label)
  };
}

// src/index.mjs
var name = "time-zone-planner";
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
async function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: "prefix",
    path: "/tz-planner-api",
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, "http://127.0.0.1");
        const sub = url.pathname.slice("/tz-planner-api".length) || "/";
        if (req.method === "GET" && sub === "/convert") {
          const input = url.searchParams.get("t") || "now";
          const zonesParam = url.searchParams.get("zones");
          const zones = zonesParam ? zonesParam.split(",").map((s) => s.trim()).filter(Boolean) : DEFAULT_ZONES;
          sendJson(res, 200, { ok: true, ...formatAcrossZones(parseFlexibleTime(input), zones) });
          return;
        }
        if (req.method === "GET" && sub === "/overlap") {
          const zonesParam = url.searchParams.get("zones") || "Asia/Shanghai,Europe/London,America/New_York";
          const zones = zonesParam.split(",").map((s) => s.trim()).filter(Boolean);
          sendJson(res, 200, { ok: true, ...computeOverlapSlots(zones) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "time-zone-planner: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "tz",
      description: 'Convert ISO-8601, RFC-2822, Unix epoch, or "now" across global IANA timezones (zero tokens)',
      input: "[iso|epoch|now]",
      handler: async (inv) => {
        try {
          const raw = String(inv?.rawInput ?? "").trim() || "now";
          const r = formatAcrossZones(parseFlexibleTime(raw));
          const lines = [
            `ISO: ${r.iso} | Epoch: ${r.epochSec}s (${r.epochMs}ms)`,
            ...r.rows.map((row) => `  ${row.zone.padEnd(20)} ${row.weekday} ${row.localTime} [${row.status}]`)
          ];
          return { kind: "success", text: lines.join("\n") };
        } catch (err) {
          return { kind: "error", text: err.message };
        }
      }
    }), "time-zone-planner: /tz");
    cmdCtx.effect(() => commands.register({
      name: "tz-overlap",
      description: "Find overlapping work (09-18) and awake (07-22) meeting hours across IANA timezones (zero tokens)",
      input: "<tz1,tz2,...>",
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? "").trim();
        const zones = raw ? raw.split(/[,\s]+/).filter(Boolean) : ["Asia/Shanghai", "Europe/London", "America/New_York"];
        const ov = computeOverlapSlots(zones);
        if (!ov.zones.length) return { kind: "error", text: "No valid IANA timezones provided." };
        const lines = [
          `Zones: ${ov.zones.join(", ")}`,
          `Business Overlap (09-18 all): ${ov.workOverlapHours.join(", ") || "none"}`,
          `Awake Overlap (07-22 all): ${ov.awakeOverlapHours.join(", ") || "none"}`
        ];
        return { kind: "success", text: lines.join("\n") };
      }
    }), "time-zone-planner: /tz-overlap");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

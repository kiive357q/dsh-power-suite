window.__ModuleLoader__.load({id:"dsh-time-zone-planner",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-time-zone-planner";
var TAB_KIND = "time-zone-planner";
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
function ClockIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "12", cy: "12", r: "9" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polyline", { points: "12 7 12 12 15.5 14" })
  ] });
}
function TimeZonePanel({ onClose }) {
  const [timeInput, setTimeInput] = (0, import_react.useState)("now");
  const [selected, setSelected] = (0, import_react.useState)(["Asia/Shanghai", "Europe/London", "America/New_York"]);
  const [tab, setTab] = (0, import_react.useState)("clock");
  const converted = (0, import_react.useMemo)(() => {
    try {
      return { ok: true, data: formatAcrossZones(parseFlexibleTime(timeInput), selected) };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }, [timeInput, selected]);
  const overlap = (0, import_react.useMemo)(() => computeOverlapSlots(selected), [selected]);
  const toggleZone = (z) => {
    setSelected((prev) => prev.includes(z) ? prev.length > 1 ? prev.filter((x) => x !== z) : prev : [...prev, z]);
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "tz-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "tz-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Time Zone Planner" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "tz-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: tab === "clock" ? "tz-primary" : "", onClick: () => setTab("clock"), children: "Convert" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: tab === "overlap" ? "tz-primary" : "", onClick: () => setTab("overlap"), children: "Overlap" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "tz-chips", children: ALL_ZONES.map((z) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: selected.includes(z) ? "tz-primary" : "", onClick: () => toggleZone(z), children: z.replace(/^[^/]+\//, "") }, z)) }),
    tab === "clock" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "tz-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "text", value: timeInput, onChange: (e) => setTimeInput(e.target.value), placeholder: "now, ISO-8601, or Unix epoch" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: () => setTimeInput((/* @__PURE__ */ new Date()).toISOString()), children: "Now ISO" })
      ] }),
      !converted.ok ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "tz-err", children: converted.error }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "tz-meta", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
            "Epoch: ",
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: converted.data.epochSec })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
            "ISO: ",
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: converted.data.iso })
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "tz-list", children: converted.data.rows.map((r) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: `tz-item st-${r.status}`, children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: r.zone }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("code", { children: [
            r.weekday,
            " ",
            r.localTime
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "tz-tag", children: r.status })
        ] }, r.zone)) })
      ] })
    ] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "tz-overlap", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "tz-meta", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
          "Business (09\u201318): ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("b", { children: [
            overlap.workOverlapHours.length,
            "h"
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
          "Awake (07\u201322): ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("b", { children: [
            overlap.awakeOverlapHours.length,
            "h"
          ] })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "tz-grid", children: overlap.slots.map((s) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: `tz-slot ${s.allWork ? "is-work" : s.allAwake ? "is-awake" : "is-night"}`, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: s.label }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: s.perZone.map((p) => `${p.zone.split("/").pop()}:${String(p.hour).padStart(2, "0")}h`).join(" \xB7 ") })
      ] }, s.utcHour)) })
    ] })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "tz-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "tz-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TimeZonePanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "tz-tbtn", title: "Multi-Timezone Converter & Meeting Overlap Planner", "aria-label": "Time Zone Planner", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClockIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".tz-tbtn {\n  display: inline-flex; align-items: center; justify-content: center;\n  width: 28px; height: 28px; border: 0; border-radius: 6px;\n  background: transparent; color: inherit; cursor: pointer;\n}\n.tz-tbtn:hover { background: rgba(128,128,128,.16); }\n.tz-mask {\n  position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;\n  background: rgba(10,12,18,.56); backdrop-filter: blur(2px);\n}\n.tz-modal {\n  width: min(740px, 94vw); max-height: 86vh; overflow: auto; border-radius: 12px;\n  background: var(--bg-primary, #14171f); color: var(--text-primary, #e7eaf0);\n  border: 1px solid rgba(148,163,184,.25); padding: 14px;\n}\n.tz-panel { display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; }\n.tz-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }\n.tz-row, .tz-chips { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }\n.tz-panel input {\n  flex: 1; min-width: 180px; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n  font-size: 12px; padding: 6px 8px; border-radius: 6px; border: 1px solid rgba(148,163,184,.28);\n  background: rgba(15,23,42,.38); color: inherit;\n}\n.tz-panel button {\n  border: 1px solid rgba(148,163,184,.3); border-radius: 6px; padding: 3px 8px;\n  background: rgba(148,163,184,.12); color: inherit; cursor: pointer; font-size: 11.5px;\n}\n.tz-panel button.tz-primary { background: #2563eb; border-color: #2563eb; color: #fff; }\n.tz-meta { display: flex; flex-wrap: wrap; gap: 12px; font-size: 12px; opacity: .88; }\n.tz-err { color: #f87171; padding: 6px 8px; border-radius: 6px; background: rgba(239,68,68,.14); }\n.tz-list, .tz-grid { display: flex; flex-direction: column; gap: 4px; max-height: 280px; overflow: auto; }\n.tz-item, .tz-slot {\n  display: flex; align-items: center; justify-content: space-between; gap: 8px;\n  padding: 5px 8px; border-radius: 6px; background: rgba(148,163,184,.08); font-size: 12px;\n}\n.tz-item.st-work, .tz-slot.is-work { border-left: 3px solid #22c55e; background: rgba(34,197,94,.12); }\n.tz-item.st-awake, .tz-slot.is-awake { border-left: 3px solid #f59e0b; background: rgba(245,158,11,.1); }\n.tz-item.st-night, .tz-slot.is-night { border-left: 3px solid #64748b; opacity: .68; }\n.tz-tag { font-size: 11px; text-transform: uppercase; opacity: .8; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "time-zone-planner: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "Time Zones",
      guide: [{ id: "time-zone-planner", order: 55, title: () => "Time Zone Planner", description: () => "IANA world clock, Unix epoch/ISO converter & 24h meeting overlap finder", icon: ClockIcon }]
    });
  }, "time-zone-planner: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TimeZonePanel, {})
  )), "time-zone-planner: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "time-zone-planner-modal", order: 77, inject: () => ({ store }) },
    ModalHost
  )), "time-zone-planner: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "time-zone-planner-trigger", order: 46, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "time-zone-planner: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

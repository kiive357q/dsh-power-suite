// Offline IANA multi-timezone converter & 24h cross-region meeting overlap planner

export const DEFAULT_ZONES = [
  'UTC',
  'Asia/Shanghai',
  'Asia/Tokyo',
  'Europe/London',
  'Europe/Berlin',
  'America/New_York',
  'America/Los_Angeles',
];

export const ALL_ZONES = [
  ...DEFAULT_ZONES,
  'Asia/Singapore',
  'Asia/Kolkata',
  'Australia/Sydney',
  'America/Chicago',
  'America/Sao_Paulo',
];

export function parseFlexibleTime(input) {
  const raw = String(input ?? '').trim();
  if (!raw || raw.toLowerCase() === 'now') return new Date();
  if (/^-?\d{10}$/.test(raw)) return new Date(Number(raw) * 1000);
  if (/^-?\d{13}$/.test(raw)) return new Date(Number(raw));
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) throw new Error(`Unrecognized date/epoch: "${raw}"`);
  return d;
}

function getZoneHour(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    hour: '2-digit',
  }).formatToParts(date);
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  return h === 24 ? 0 : h;
}

function classifyHour(h) {
  if (h >= 9 && h < 18) return 'work';
  if (h >= 7 && h < 22) return 'awake';
  return 'night';
}

export function formatAcrossZones(dateInput, zones = DEFAULT_ZONES) {
  const d = dateInput instanceof Date ? dateInput : parseFlexibleTime(dateInput);
  const rows = [];
  for (const zone of zones) {
    try {
      const localTime = new Intl.DateTimeFormat('sv-SE', {
        timeZone: zone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }).format(d);
      const weekday = new Intl.DateTimeFormat('en-US', { timeZone: zone, weekday: 'short' }).format(d);
      const localHour = getZoneHour(d, zone);
      rows.push({ zone, localTime, weekday, localHour, status: classifyHour(localHour) });
    } catch {
      rows.push({ zone, error: `Invalid IANA timezone: ${zone}` });
    }
  }
  return {
    iso: d.toISOString(),
    rfc2822: d.toUTCString(),
    epochSec: Math.floor(d.getTime() / 1000),
    epochMs: d.getTime(),
    rows,
  };
}

export function computeOverlapSlots(zones = ['Asia/Shanghai', 'Europe/London', 'America/New_York'], refDate = new Date()) {
  const validZones = zones.filter((z) => {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: z });
      return true;
    } catch {
      return false;
    }
  });
  const baseDay = Date.UTC(refDate.getUTCFullYear(), refDate.getUTCMonth(), refDate.getUTCDate(), 0, 0, 0);
  const slots = [];
  for (let utcHour = 0; utcHour < 24; utcHour++) {
    const dt = new Date(baseDay + utcHour * 3600_000);
    const perZone = validZones.map((zone) => {
      const hour = getZoneHour(dt, zone);
      return { zone, hour, status: classifyHour(hour) };
    });
    const allWork = perZone.length > 0 && perZone.every((z) => z.status === 'work');
    const allAwake = perZone.length > 0 && perZone.every((z) => z.status !== 'night');
    slots.push({ utcHour, label: `${String(utcHour).padStart(2, '0')}:00 UTC`, perZone, allWork, allAwake });
  }
  return {
    zones: validZones,
    slots,
    workOverlapHours: slots.filter((s) => s.allWork).map((s) => s.label),
    awakeOverlapHours: slots.filter((s) => s.allAwake).map((s) => s.label),
  };
}

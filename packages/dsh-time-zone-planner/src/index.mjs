import { computeOverlapSlots, DEFAULT_ZONES, formatAcrossZones, parseFlexibleTime } from './tz-core.mjs';

export const name = 'time-zone-planner';
export const inject = ['webServer'];

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

export async function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/tz-planner-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/tz-planner-api'.length) || '/';
        if (req.method === 'GET' && sub === '/convert') {
          const input = url.searchParams.get('t') || 'now';
          const zonesParam = url.searchParams.get('zones');
          const zones = zonesParam ? zonesParam.split(',').map((s) => s.trim()).filter(Boolean) : DEFAULT_ZONES;
          sendJson(res, 200, { ok: true, ...formatAcrossZones(parseFlexibleTime(input), zones) });
          return;
        }
        if (req.method === 'GET' && sub === '/overlap') {
          const zonesParam = url.searchParams.get('zones') || 'Asia/Shanghai,Europe/London,America/New_York';
          const zones = zonesParam.split(',').map((s) => s.trim()).filter(Boolean);
          sendJson(res, 200, { ok: true, ...computeOverlapSlots(zones) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'time-zone-planner: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'tz',
      description: 'Convert ISO-8601, RFC-2822, Unix epoch, or "now" across global IANA timezones (zero tokens)',
      input: { hint: '[iso|epoch|now]' },
      handler: async (inv) => {
        try {
          const raw = String(inv?.rawInput ?? '').trim() || 'now';
          const r = formatAcrossZones(parseFlexibleTime(raw));
          const lines = [
            `ISO: ${r.iso} | Epoch: ${r.epochSec}s (${r.epochMs}ms)`,
            ...r.rows.map((row) => `  ${row.zone.padEnd(20)} ${row.weekday} ${row.localTime} [${row.status}]`),
          ];
          return { kind: 'success', text: lines.join('\n') };
        } catch (err) {
          return { kind: 'error', text: err.message };
        }
      },
    }), 'time-zone-planner: /tz');

    cmdCtx.effect(() => commands.register({
      name: 'tz-overlap',
      description: 'Find overlapping work (09-18) and awake (07-22) meeting hours across IANA timezones (zero tokens)',
      input: { hint: '<tz1,tz2,...>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '').trim();
        const zones = raw ? raw.split(/[,\s]+/).filter(Boolean) : ['Asia/Shanghai', 'Europe/London', 'America/New_York'];
        const ov = computeOverlapSlots(zones);
        if (!ov.zones.length) return { kind: 'error', text: 'No valid IANA timezones provided.' };
        const lines = [
          `Zones: ${ov.zones.join(', ')}`,
          `Business Overlap (09-18 all): ${ov.workOverlapHours.join(', ') || 'none'}`,
          `Awake Overlap (07-22 all): ${ov.awakeOverlapHours.join(', ') || 'none'}`,
        ];
        return { kind: 'success', text: lines.join('\n') };
      },
    }), 'time-zone-planner: /tz-overlap');
  });
}

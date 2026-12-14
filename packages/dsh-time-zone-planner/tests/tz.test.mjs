import test from 'node:test';
import assert from 'node:assert/strict';
import { computeOverlapSlots, formatAcrossZones, parseFlexibleTime } from '../src/tz-core.mjs';
import { apply } from '../src/index.mjs';

test('parseFlexibleTime, formatAcrossZones & computeOverlapSlots convert epochs and find overlap windows', () => {
  const d = parseFlexibleTime('1700000000');
  assert.equal(d.toISOString(), '2023-11-14T22:13:20.000Z');

  const conv = formatAcrossZones(d, ['UTC', 'Asia/Shanghai', 'America/New_York']);
  assert.equal(conv.epochSec, 1700000000);
  assert.equal(conv.rows.length, 3);
  assert.match(conv.rows[1].localTime, /^2023-11-15 06:13:20/);

  const ov = computeOverlapSlots(['Asia/Shanghai', 'Asia/Tokyo'], d);
  assert.ok(ov.workOverlapHours.length >= 7);
});

test('host plugin serves /tz and /tz-overlap slash commands', async () => {
  const cmds = new Map();
  const ctx = {
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  };
  await apply(ctx);

  const r1 = await cmds.get('tz').handler({ rawInput: '1700000000' });
  assert.equal(r1.kind, 'success');
  assert.match(r1.text, /Asia\/Shanghai/);

  const r2 = await cmds.get('tz-overlap').handler({ rawInput: 'Europe/London,Europe/Berlin' });
  assert.equal(r2.kind, 'success');
  assert.match(r2.text, /Business Overlap/);
});

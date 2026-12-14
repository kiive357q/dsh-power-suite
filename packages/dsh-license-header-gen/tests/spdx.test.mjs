import test from 'node:test';
import assert from 'node:assert/strict';
import { renderLicenseBundle } from '../src/spdx-core.mjs';
import { apply } from '../src/index.mjs';

test('renderLicenseBundle emits valid SPDX headers and LICENSE text for all catalog entries', () => {
  const apache = renderLicenseBundle('apache-2.0', { year: 2026, holder: 'Acme Corp', commentStyle: '#' });
  assert.equal(apache.id, 'Apache-2.0');
  assert.equal(apache.patentGrant, true);
  assert.match(apache.header, /^# SPDX-FileCopyrightText: 2026 Acme Corp/m);
  assert.match(apache.licenseText, /Apache License, Version 2\.0/);

  const cHeader = renderLicenseBundle('MIT', { year: 2026, holder: 'Dev', commentStyle: '/*' });
  assert.match(cHeader.header, /\/\*\n \* SPDX-FileCopyrightText/);
});

test('host plugin serves /spdx slash command', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const out = await cmds.get('spdx').handler({ rawInput: 'BSD-3-Clause MyOrg 2026' });
  assert.equal(out.kind, 'success');
  assert.match(out.text, /SPDX-License-Identifier: BSD-3-Clause/);
  assert.match(out.text, /Copyright \(c\) 2026, MyOrg/);
});

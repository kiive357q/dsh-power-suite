import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { auditMcpConfig } from '../src/mcp-core.mjs';
import { apply } from '../src/index.mjs';

test('auditMcpConfig catches missing transport, npx without -y, hardcoded secrets & emits sanitized JSON', () => {
  const cfg = JSON.stringify({
    mcpServers: {
      a: { command: 'npx', args: ['pkg'], env: { API_TOKEN: 'raw_secret_val_999' } },
      broken: {},
    },
  });
  const r = auditMcpConfig(cfg);
  const rules = new Set(r.findings.map((f) => f.rule));
  assert.ok(rules.has('MCP_NPX_NO_YES'));
  assert.ok(rules.has('MCP_HARDCODED_SECRET'));
  assert.ok(rules.has('MCP_NO_TRANSPORT'));
  assert.match(r.sanitizedJson, /\$\{API_TOKEN\}/);
});

test('host plugin serves /mcp-lint slash command', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const dir = await mkdtemp(join(tmpdir(), 'dsh-mcp-'));
  try {
    const f = join(dir, 'mcp.json');
    await writeFile(f, JSON.stringify({ mcpServers: { local: { url: 'http://127.0.0.1:8080/sse' } } }));
    const out = await cmds.get('mcp-lint').handler({ rawInput: f });
    assert.equal(out.kind, 'success');
    assert.match(out.text, /100\/100/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

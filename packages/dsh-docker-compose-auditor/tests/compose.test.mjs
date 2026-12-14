import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { auditComposeYaml } from '../src/compose-core.mjs';
import { apply } from '../src/index.mjs';

test('auditComposeYaml detects port collisions, circular depends_on, docker.sock & privileged mode', () => {
  const bad = `services:
  a:
    image: app:latest
    privileged: true
    ports:
      - "8080:80"
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
    depends_on:
      - b
  b:
    image: worker:1.0
    ports:
      - "8080:90"
    depends_on:
      - a`;
  const r = auditComposeYaml(bad);
  const rules = new Set(r.findings.map((f) => f.rule));
  assert.ok(rules.has('COMPOSE_PORT_COLLISION'));
  assert.ok(rules.has('COMPOSE_DEPENDS_CYCLE'));
  assert.ok(rules.has('COMPOSE_DOCKER_SOCK'));
  assert.ok(rules.has('COMPOSE_PRIVILEGED'));
  assert.ok(rules.has('COMPOSE_LATEST_TAG'));
});

test('host plugin serves /compose-audit slash command', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const dir = await mkdtemp(join(tmpdir(), 'dsh-cmp-'));
  try {
    const f = join(dir, 'compose.yaml');
    await writeFile(f, 'services:\n  api:\n    image: node:22-alpine\n    restart: unless-stopped\n', 'utf8');
    const out = await cmds.get('compose-audit').handler({ rawInput: f });
    assert.equal(out.kind, 'success');
    assert.match(out.text, /100\/100/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

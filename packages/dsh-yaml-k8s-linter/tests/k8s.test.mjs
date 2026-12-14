import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { auditYamlK8s } from '../src/k8s-core.mjs';
import { apply } from '../src/index.mjs';

test('auditYamlK8s detects tab indentation, duplicate keys & Kubernetes security risks', () => {
  const bad = `apiVersion: apps/v1
kind: Deployment
metadata:
  name: risky
  name: duplicate
spec:
\tprivileged: true
  containers:
    - name: app
      image: app:latest
      env:
        - name: API_TOKEN
          value: plain`;

  const r = auditYamlK8s(bad);
  const rules = new Set(r.findings.map((f) => f.rule));
  assert.ok(rules.has('YAML_DUP_KEY'));
  assert.ok(rules.has('YAML_TAB_INDENT'));
  assert.ok(rules.has('K8S_PRIVILEGED'));
  assert.ok(rules.has('K8S_MUTABLE_IMAGE'));
  assert.ok(rules.has('K8S_PLAINTEXT_SECRET'));
  assert.ok(r.score < 50);

  const clean = `apiVersion: apps/v1
kind: Deployment
metadata:
  name: hardened
  namespace: prod
spec:
  template:
    spec:
      securityContext:
        runAsNonRoot: true
      containers:
        - name: app
          image: ghcr.io/org/app:1.4.2
          securityContext:
            readOnlyRootFilesystem: true
          resources:
            requests:
              cpu: 100m
            limits:
              cpu: 500m
          readinessProbe:
            httpGet:
              path: /health
          livenessProbe:
            httpGet:
              path: /health`;
  const ok = auditYamlK8s(clean);
  assert.equal(ok.score, 100);
  assert.equal(ok.grade, 'A');
});

test('host plugin serves /k8s-audit slash command', async () => {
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

  const dir = await mkdtemp(join(tmpdir(), 'dsh-k8s-'));
  try {
    const f = join(dir, 'deploy.yaml');
    await writeFile(f, 'apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: web\nspec:\n  image: nginx:latest\n', 'utf8');
    const out = await cmds.get('k8s-audit').handler({ rawInput: f });
    assert.match(out.text, /K8S_MUTABLE_IMAGE/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

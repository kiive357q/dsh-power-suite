// Offline YAML syntax/indentation linter & Kubernetes manifest hardening auditor

const WORKLOAD_KINDS = new Set(['Deployment', 'StatefulSet', 'DaemonSet', 'Pod', 'Job', 'CronJob', 'ReplicaSet']);

function lintYamlSyntax(rawText) {
  const issues = [];
  const lines = String(rawText ?? '').split(/\r?\n/);
  const blockStack = [{ indent: -1, keys: new Set() }];

  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    const lineNo = i + 1;
    if (/^\s*#/.test(ln) || !ln.trim()) continue;
    if (/^---\s*$/.test(ln) || /^\.\.\.\s*$/.test(ln)) {
      blockStack.length = 1;
      blockStack[0].keys = new Set();
      continue;
    }

    if (/^\s*\t/.test(ln)) {
      issues.push({ severity: 'error', rule: 'YAML_TAB_INDENT', line: lineNo, message: 'Tab indentation is forbidden in YAML; use spaces.' });
    }

    const leading = ln.match(/^ */)[0].length;
    const trimmed = ln.trim();
    if (trimmed.startsWith('- ')) {
      while (blockStack.length > 1 && blockStack[blockStack.length - 1].indent >= leading) {
        blockStack.pop();
      }
      blockStack.push({ indent: leading + 1, keys: new Set() });
      continue;
    }

    const keyMatch = /^([A-Za-z0-9_.-]+)\s*:/.exec(trimmed);
    if (keyMatch) {
      const key = keyMatch[1];
      while (blockStack.length > 1 && blockStack[blockStack.length - 1].indent > leading) {
        blockStack.pop();
      }
      if (blockStack[blockStack.length - 1].indent < leading) {
        blockStack.push({ indent: leading, keys: new Set() });
      }
      const cur = blockStack[blockStack.length - 1];
      if (cur.keys.has(key)) {
        issues.push({ severity: 'error', rule: 'YAML_DUP_KEY', line: lineNo, message: `Duplicate mapping key "${key}" in the same YAML block.` });
      }
      cur.keys.add(key);
    }
  }
  return issues;
}

function auditK8sDocument(docText, docIndex) {
  const kind = (docText.match(/^\s*kind\s*:\s*["']?([A-Za-z0-9_-]+)["']?/m) || [])[1] || null;
  const apiVersion = (docText.match(/^\s*apiVersion\s*:\s*["']?([^\s#"']+)["']?/m) || [])[1] || null;
  const name = (docText.match(/^\s*name\s*:\s*["']?([^\s#"']+)["']?/m) || [])[1] || `doc-${docIndex + 1}`;
  const findings = [];
  if (!kind || !apiVersion) return { kind, apiVersion, name, findings, isK8s: false };

  if (!/^\s*namespace\s*:/m.test(docText) && !['Namespace', 'ClusterRole', 'ClusterRoleBinding', 'PersistentVolume'].includes(kind)) {
    findings.push({ severity: 'info', rule: 'K8S_NO_NAMESPACE', message: `${kind}/${name}: metadata.namespace is omitted (defaults to "default").` });
  }

  if (WORKLOAD_KINDS.has(kind)) {
    const images = [...docText.matchAll(/^\s*-?\s*image\s*:\s*["']?([^\s#"']+)["']?/gm)].map((m) => m[1]);
    for (const img of images) {
      if (/:latest$/i.test(img) || (!img.includes(':') && !img.includes('@sha256:'))) {
        findings.push({ severity: 'warn', rule: 'K8S_MUTABLE_IMAGE', message: `Container image "${img}" uses :latest or omits an explicit tag/digest.` });
      }
    }
    if (!/\bresources\s*:/m.test(docText) || !/\blimits\s*:/m.test(docText) || !/\brequests\s*:/m.test(docText)) {
      findings.push({ severity: 'warn', rule: 'K8S_NO_RESOURCES', message: 'Missing container resources.requests / resources.limits (OOM/noisy-neighbor risk).' });
    }
    if (/\bprivileged\s*:\s*true\b/i.test(docText)) {
      findings.push({ severity: 'error', rule: 'K8S_PRIVILEGED', message: 'Container sets securityContext.privileged: true.' });
    }
    if (/\bhostNetwork\s*:\s*true\b/i.test(docText) || /\bhostPID\s*:\s*true\b/i.test(docText)) {
      findings.push({ severity: 'error', rule: 'K8S_HOST_NS', message: 'Pod shares hostNetwork or hostPID namespace.' });
    }
    if (!/\brunAsNonRoot\s*:\s*true\b/i.test(docText)) {
      findings.push({ severity: 'warn', rule: 'K8S_RUN_AS_ROOT', message: 'Missing securityContext.runAsNonRoot: true.' });
    }
    if (!/\breadOnlyRootFilesystem\s*:\s*true\b/i.test(docText)) {
      findings.push({ severity: 'info', rule: 'K8S_WRITABLE_ROOTFS', message: 'Consider setting securityContext.readOnlyRootFilesystem: true.' });
    }
    if (!/\breadinessProbe\s*:/m.test(docText) || !/\blivenessProbe\s*:/m.test(docText)) {
      findings.push({ severity: 'warn', rule: 'K8S_NO_PROBES', message: 'Missing readinessProbe or livenessProbe for workload health management.' });
    }
    if (/name\s*:\s*["']?[A-Z0-9_]*(?:PASSWORD|SECRET|TOKEN|API_KEY)["']?\s*\n\s*value\s*:/m.test(docText)) {
      findings.push({ severity: 'error', rule: 'K8S_PLAINTEXT_SECRET', message: 'Sensitive env var uses plaintext "value:" instead of "valueFrom.secretKeyRef".' });
    }
  }

  return { kind, apiVersion, name, findings, isK8s: true };
}

export function auditYamlK8s(rawText) {
  const syntaxIssues = lintYamlSyntax(rawText);
  const docs = String(rawText ?? '').split(/^---\s*$/m).filter((d) => d.trim());
  const resources = docs.map((d, idx) => auditK8sDocument(d, idx));
  const k8sIssues = resources.flatMap((r) => r.findings);
  const allFindings = [...syntaxIssues, ...k8sIssues];

  let score = 100;
  for (const f of allFindings) {
    if (f.severity === 'error') score -= 22;
    else if (f.severity === 'warn') score -= 10;
    else score -= 4;
  }
  score = Math.max(0, score);
  const grade = score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : score >= 40 ? 'D' : 'F';

  return {
    score,
    grade,
    docCount: docs.length,
    resources: resources.filter((r) => r.isK8s).map(({ kind, apiVersion, name }) => ({ kind, apiVersion, name })),
    findings: allFindings,
    counts: {
      error: allFindings.filter((f) => f.severity === 'error').length,
      warn: allFindings.filter((f) => f.severity === 'warn').length,
      info: allFindings.filter((f) => f.severity === 'info').length,
    },
  };
}

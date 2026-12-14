// src/index.mjs
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

// src/k8s-core.mjs
var WORKLOAD_KINDS = /* @__PURE__ */ new Set(["Deployment", "StatefulSet", "DaemonSet", "Pod", "Job", "CronJob", "ReplicaSet"]);
function lintYamlSyntax(rawText) {
  const issues = [];
  const lines = String(rawText ?? "").split(/\r?\n/);
  const blockStack = [{ indent: -1, keys: /* @__PURE__ */ new Set() }];
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    const lineNo = i + 1;
    if (/^\s*#/.test(ln) || !ln.trim()) continue;
    if (/^---\s*$/.test(ln) || /^\.\.\.\s*$/.test(ln)) {
      blockStack.length = 1;
      blockStack[0].keys = /* @__PURE__ */ new Set();
      continue;
    }
    if (/^\s*\t/.test(ln)) {
      issues.push({ severity: "error", rule: "YAML_TAB_INDENT", line: lineNo, message: "Tab indentation is forbidden in YAML; use spaces." });
    }
    const leading = ln.match(/^ */)[0].length;
    const trimmed = ln.trim();
    if (trimmed.startsWith("- ")) {
      while (blockStack.length > 1 && blockStack[blockStack.length - 1].indent >= leading) {
        blockStack.pop();
      }
      blockStack.push({ indent: leading + 1, keys: /* @__PURE__ */ new Set() });
      continue;
    }
    const keyMatch = /^([A-Za-z0-9_.-]+)\s*:/.exec(trimmed);
    if (keyMatch) {
      const key = keyMatch[1];
      while (blockStack.length > 1 && blockStack[blockStack.length - 1].indent > leading) {
        blockStack.pop();
      }
      if (blockStack[blockStack.length - 1].indent < leading) {
        blockStack.push({ indent: leading, keys: /* @__PURE__ */ new Set() });
      }
      const cur = blockStack[blockStack.length - 1];
      if (cur.keys.has(key)) {
        issues.push({ severity: "error", rule: "YAML_DUP_KEY", line: lineNo, message: `Duplicate mapping key "${key}" in the same YAML block.` });
      }
      cur.keys.add(key);
    }
  }
  return issues;
}
function auditK8sDocument(docText, docIndex) {
  const kind = (docText.match(/^\s*kind\s*:\s*["']?([A-Za-z0-9_-]+)["']?/m) || [])[1] || null;
  const apiVersion = (docText.match(/^\s*apiVersion\s*:\s*["']?([^\s#"']+)["']?/m) || [])[1] || null;
  const name2 = (docText.match(/^\s*name\s*:\s*["']?([^\s#"']+)["']?/m) || [])[1] || `doc-${docIndex + 1}`;
  const findings = [];
  if (!kind || !apiVersion) return { kind, apiVersion, name: name2, findings, isK8s: false };
  if (!/^\s*namespace\s*:/m.test(docText) && !["Namespace", "ClusterRole", "ClusterRoleBinding", "PersistentVolume"].includes(kind)) {
    findings.push({ severity: "info", rule: "K8S_NO_NAMESPACE", message: `${kind}/${name2}: metadata.namespace is omitted (defaults to "default").` });
  }
  if (WORKLOAD_KINDS.has(kind)) {
    const images = [...docText.matchAll(/^\s*-?\s*image\s*:\s*["']?([^\s#"']+)["']?/gm)].map((m) => m[1]);
    for (const img of images) {
      if (/:latest$/i.test(img) || !img.includes(":") && !img.includes("@sha256:")) {
        findings.push({ severity: "warn", rule: "K8S_MUTABLE_IMAGE", message: `Container image "${img}" uses :latest or omits an explicit tag/digest.` });
      }
    }
    if (!/\bresources\s*:/m.test(docText) || !/\blimits\s*:/m.test(docText) || !/\brequests\s*:/m.test(docText)) {
      findings.push({ severity: "warn", rule: "K8S_NO_RESOURCES", message: "Missing container resources.requests / resources.limits (OOM/noisy-neighbor risk)." });
    }
    if (/\bprivileged\s*:\s*true\b/i.test(docText)) {
      findings.push({ severity: "error", rule: "K8S_PRIVILEGED", message: "Container sets securityContext.privileged: true." });
    }
    if (/\bhostNetwork\s*:\s*true\b/i.test(docText) || /\bhostPID\s*:\s*true\b/i.test(docText)) {
      findings.push({ severity: "error", rule: "K8S_HOST_NS", message: "Pod shares hostNetwork or hostPID namespace." });
    }
    if (!/\brunAsNonRoot\s*:\s*true\b/i.test(docText)) {
      findings.push({ severity: "warn", rule: "K8S_RUN_AS_ROOT", message: "Missing securityContext.runAsNonRoot: true." });
    }
    if (!/\breadOnlyRootFilesystem\s*:\s*true\b/i.test(docText)) {
      findings.push({ severity: "info", rule: "K8S_WRITABLE_ROOTFS", message: "Consider setting securityContext.readOnlyRootFilesystem: true." });
    }
    if (!/\breadinessProbe\s*:/m.test(docText) || !/\blivenessProbe\s*:/m.test(docText)) {
      findings.push({ severity: "warn", rule: "K8S_NO_PROBES", message: "Missing readinessProbe or livenessProbe for workload health management." });
    }
    if (/name\s*:\s*["']?[A-Z0-9_]*(?:PASSWORD|SECRET|TOKEN|API_KEY)["']?\s*\n\s*value\s*:/m.test(docText)) {
      findings.push({ severity: "error", rule: "K8S_PLAINTEXT_SECRET", message: 'Sensitive env var uses plaintext "value:" instead of "valueFrom.secretKeyRef".' });
    }
  }
  return { kind, apiVersion, name: name2, findings, isK8s: true };
}
function auditYamlK8s(rawText) {
  const syntaxIssues = lintYamlSyntax(rawText);
  const docs = String(rawText ?? "").split(/^---\s*$/m).filter((d) => d.trim());
  const resources = docs.map((d, idx) => auditK8sDocument(d, idx));
  const k8sIssues = resources.flatMap((r) => r.findings);
  const allFindings = [...syntaxIssues, ...k8sIssues];
  let score = 100;
  for (const f of allFindings) {
    if (f.severity === "error") score -= 22;
    else if (f.severity === "warn") score -= 10;
    else score -= 4;
  }
  score = Math.max(0, score);
  const grade = score >= 90 ? "A" : score >= 75 ? "B" : score >= 60 ? "C" : score >= 40 ? "D" : "F";
  return {
    score,
    grade,
    docCount: docs.length,
    resources: resources.filter((r) => r.isK8s).map(({ kind, apiVersion, name: name2 }) => ({ kind, apiVersion, name: name2 })),
    findings: allFindings,
    counts: {
      error: allFindings.filter((f) => f.severity === "error").length,
      warn: allFindings.filter((f) => f.severity === "warn").length,
      info: allFindings.filter((f) => f.severity === "info").length
    }
  };
}

// src/index.mjs
var name = "yaml-k8s-linter";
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
async function readJsonBody(req, maxBytes = 512 * 1024) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) {
      const err = new Error("Payload too large");
      err.status = 413;
      throw err;
    }
    chunks.push(chunk);
  }
  if (!size) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
async function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: "prefix",
    path: "/k8s-lint-api",
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, "http://127.0.0.1").pathname.slice("/k8s-lint-api".length) || "/";
        if (req.method === "POST" && sub === "/audit") {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, ...auditYamlK8s(body.yaml ?? "") });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "yaml-k8s-linter: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "k8s-audit",
      description: "Audit a local YAML / Kubernetes manifest offline for syntax, security & reliability issues (zero tokens)",
      input: "<manifest.yaml>",
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? "").trim();
        if (!file) return { kind: "error", text: "Usage: /k8s-audit <manifest.yaml>" };
        try {
          const yaml = await readFile(resolve(file), "utf8");
          const r = auditYamlK8s(yaml);
          const lines = [
            `YAML/K8s Audit Score: ${r.score}/100 (Grade ${r.grade}) | Docs: ${r.docCount} | Errors: ${r.counts.error}, Warns: ${r.counts.warn}, Info: ${r.counts.info}`
          ];
          if (r.resources.length) {
            lines.push(`Resources: ${r.resources.map((x) => `${x.kind}/${x.name}`).join(", ")}`);
          }
          for (const f of r.findings.slice(0, 15)) {
            lines.push(`  [${f.severity.toUpperCase()}] ${f.rule}${f.line ? ` (L${f.line})` : ""}: ${f.message}`);
          }
          return { kind: r.counts.error > 0 ? "error" : "success", text: lines.join("\n") };
        } catch (err) {
          return { kind: "error", text: `K8s audit error: ${err.message}` };
        }
      }
    }), "yaml-k8s-linter: /k8s-audit");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

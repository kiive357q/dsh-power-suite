// src/index.mjs
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

// src/gha-core.mjs
var UNTRUSTED_EXPR_RE = /\$\{\{\s*github\.event\.(?:issue\.title|issue\.body|pull_request\.title|pull_request\.body|pull_request\.head\.ref|comment\.body|review\.body|head_commit\.message)\s*\}\}/i;
function auditWorkflowYaml(rawYaml) {
  const src = String(rawYaml ?? "");
  const lines = src.split(/\r?\n/);
  const findings = [];
  const actions = [];
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    const lineNo = i + 1;
    if (UNTRUSTED_EXPR_RE.test(ln)) {
      findings.push({
        severity: "error",
        rule: "GHA_SCRIPT_INJECTION",
        line: lineNo,
        message: "Untrusted GitHub event field interpolated directly via ${{ ... }} (pass through env: variable instead)."
      });
    }
    if (/::(?:set-output|save-state)\b/.test(ln)) {
      findings.push({
        severity: "warn",
        rule: "GHA_DEPRECATED_CMD",
        line: lineNo,
        message: "Deprecated ::set-output / ::save-state command (use $GITHUB_OUTPUT / $GITHUB_STATE)."
      });
    }
    const usesMatch = /^\s*-?\s*uses\s*:\s*["']?([^"'\s#]+)["']?/.exec(ln);
    if (usesMatch) {
      const ref = usesMatch[1];
      if (!ref.startsWith("./") && !ref.startsWith("docker://")) {
        actions.push({ ref, line: lineNo });
        const at = ref.lastIndexOf("@");
        const tag = at >= 0 ? ref.slice(at + 1) : "";
        if (!/^[0-9a-f]{40}$/i.test(tag)) {
          findings.push({
            severity: "warn",
            rule: "GHA_UNPINNED_ACTION",
            line: lineNo,
            message: `Action "${ref}" is not pinned to a full 40-char commit SHA.`
          });
        }
      }
    }
  }
  if (/\bpull_request_target\b/.test(src) && /github\.event\.pull_request\.head\.(?:sha|ref)/.test(src)) {
    findings.push({
      severity: "error",
      rule: "GHA_PWN_REQUEST",
      line: null,
      message: "pull_request_target checks out untrusted PR head ref (critical pwn-request privilege escalation risk)."
    });
  }
  if (/^\s*permissions\s*:\s*write-all\b/m.test(src)) {
    findings.push({
      severity: "error",
      rule: "GHA_WRITE_ALL",
      line: null,
      message: "Workflow grants permissions: write-all to GITHUB_TOKEN (violates least privilege)."
    });
  } else if (!/^\s*permissions\s*:/m.test(src)) {
    findings.push({
      severity: "warn",
      rule: "GHA_NO_PERMISSIONS",
      line: null,
      message: "Missing explicit top-level permissions: block (recommended: permissions: { contents: read })."
    });
  }
  if (!/^\s*timeout-minutes\s*:/m.test(src)) {
    findings.push({
      severity: "warn",
      rule: "GHA_NO_TIMEOUT",
      line: null,
      message: "Jobs omit timeout-minutes (defaults to 360 minutes; set explicit limit to stop runaway runners)."
    });
  }
  if (!/^\s*concurrency\s*:/m.test(src)) {
    findings.push({
      severity: "info",
      rule: "GHA_NO_CONCURRENCY",
      line: null,
      message: "Consider adding concurrency: with cancel-in-progress: true for PR runs."
    });
  }
  let score = 100;
  for (const f of findings) {
    if (f.severity === "error") score -= 26;
    else if (f.severity === "warn") score -= 10;
    else score -= 4;
  }
  score = Math.max(0, score);
  const grade = score >= 90 ? "A" : score >= 75 ? "B" : score >= 60 ? "C" : score >= 40 ? "D" : "F";
  return {
    score,
    grade,
    actionCount: actions.length,
    findings,
    counts: {
      error: findings.filter((f) => f.severity === "error").length,
      warn: findings.filter((f) => f.severity === "warn").length,
      info: findings.filter((f) => f.severity === "info").length
    }
  };
}

// src/index.mjs
var name = "github-actions-linter";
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
async function readJsonBody(req, maxBytes = 256 * 1024) {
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
    path: "/gha-lint-api",
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, "http://127.0.0.1").pathname.slice("/gha-lint-api".length) || "/";
        if (req.method === "POST" && sub === "/audit") {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, ...auditWorkflowYaml(body.yaml ?? "") });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "github-actions-linter: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "gha-audit",
      description: "Audit a local GitHub Actions workflow YAML file for supply-chain & injection risks (zero tokens)",
      input: "<workflow.yml>",
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? "").trim();
        if (!file) return { kind: "error", text: "Usage: /gha-audit <path-to-workflow.yml>" };
        try {
          const yaml = await readFile(resolve(file), "utf8");
          const r = auditWorkflowYaml(yaml);
          const lines = [
            `GitHub Actions Audit: ${r.score}/100 (Grade ${r.grade}) | Actions: ${r.actionCount} | Errors: ${r.counts.error}, Warns: ${r.counts.warn}`,
            ...r.findings.slice(0, 15).map((f) => `  [${f.severity.toUpperCase()}] ${f.rule}${f.line ? ` (L${f.line})` : ""}: ${f.message}`)
          ];
          return { kind: r.counts.error > 0 ? "error" : "success", text: lines.join("\n") };
        } catch (err) {
          return { kind: "error", text: `GHA audit error: ${err.message}` };
        }
      }
    }), "github-actions-linter: /gha-audit");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

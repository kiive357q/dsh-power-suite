// src/index.mjs
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";

// src/docker-core.mjs
function auditDockerfile(rawText) {
  const lines = String(rawText || "").split(/\r?\n/);
  const findings = [];
  let stageCount = 0;
  let lastUser = "";
  let hasHealthcheck = false;
  let hasWorkdir = false;
  lines.forEach((rawLine, idx) => {
    const lineNo = idx + 1;
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) return;
    const fromMatch = /^FROM\s+(?:--platform=\S+\s+)?([^\s]+)/i.exec(line);
    if (fromMatch) {
      stageCount += 1;
      const image = fromMatch[1];
      if (!image.includes(":") && !image.includes("@sha256:") && image.toLowerCase() !== "scratch") {
        findings.push({ line: lineNo, severity: "medium", rule: "DF001", message: `Unpinned base image "${image}" (pin explicit tag or @sha256 digest).` });
      } else if (/:latest$/i.test(image)) {
        findings.push({ line: lineNo, severity: "medium", rule: "DF002", message: `Avoid mutable ":latest" tag on "${image}".` });
      }
      return;
    }
    if (/^USER\s+/i.test(line)) {
      lastUser = line.replace(/^USER\s+/i, "").trim().toLowerCase();
      return;
    }
    if (/^HEALTHCHECK\s+/i.test(line)) {
      hasHealthcheck = true;
      return;
    }
    if (/^WORKDIR\s+/i.test(line)) {
      hasWorkdir = true;
      const dir = line.replace(/^WORKDIR\s+/i, "").trim();
      if (!dir.startsWith("/") && !dir.startsWith("$")) {
        findings.push({ line: lineNo, severity: "low", rule: "DF003", message: `Use an absolute WORKDIR path instead of "${dir}".` });
      }
      return;
    }
    if (/^ADD\s+https?:\/\//i.test(line)) {
      findings.push({ line: lineNo, severity: "high", rule: "DF004", message: "Avoid ADD with remote URLs; use curl/wget with checksum verification." });
    } else if (/^ADD\s+/i.test(line) && !/\.(?:tar|tgz|gz|bz2|xz)\b/i.test(line)) {
      findings.push({ line: lineNo, severity: "low", rule: "DF005", message: "Prefer COPY over ADD for local files/directories." });
    }
    if (/^ENV\s+[^\n]*(?:SECRET|PASSWORD|TOKEN|API_KEY)\s*=/i.test(line) || /^ARG\s+[^\n]*(?:SECRET|PASSWORD|TOKEN|API_KEY)\s*=/i.test(line)) {
      findings.push({ line: lineNo, severity: "high", rule: "DF006", message: "Never bake secrets into ENV/ARG layers; use runtime secrets or BuildKit --mount=type=secret." });
    }
    if (/^RUN\s+.*(?:curl|wget)\s+[^\n|]+\|\s*(?:sh|bash)\b/i.test(line)) {
      findings.push({ line: lineNo, severity: "high", rule: "DF007", message: "Pipe-to-shell remote script execution detected in RUN." });
    }
    if (/^RUN\s+.*apt-get\s+install/i.test(line) && !/--no-install-recommends/i.test(line)) {
      findings.push({ line: lineNo, severity: "low", rule: "DF008", message: "Add --no-install-recommends and clean /var/lib/apt/lists/* to shrink image size." });
    }
    if (/^RUN\s+.*\bsudo\b/i.test(line)) {
      findings.push({ line: lineNo, severity: "medium", rule: "DF009", message: "Avoid sudo inside Dockerfile RUN commands." });
    }
  });
  if (stageCount > 0 && (!lastUser || lastUser === "root" || lastUser === "0" || lastUser === "0:0")) {
    findings.push({ line: lines.length, severity: "high", rule: "DF010", message: "Final stage runs as root; add a dedicated non-root USER." });
  }
  if (stageCount > 0 && !hasWorkdir) {
    findings.push({ line: 1, severity: "low", rule: "DF011", message: "Define an explicit WORKDIR." });
  }
  if (stageCount > 0 && !hasHealthcheck) {
    findings.push({ line: lines.length, severity: "low", rule: "DF012", message: "Consider adding a HEALTHCHECK instruction for production readiness." });
  }
  const penalty = findings.reduce((acc, f) => acc + (f.severity === "high" ? 20 : f.severity === "medium" ? 10 : 4), 0);
  const score = Math.max(0, 100 - penalty);
  return {
    stageCount,
    multiStage: stageCount > 1,
    hasNonRootUser: Boolean(lastUser && lastUser !== "root" && lastUser !== "0" && lastUser !== "0:0"),
    score,
    grade: score >= 90 ? "A" : score >= 75 ? "B" : score >= 60 ? "C" : "D",
    findings
  };
}

// src/index.mjs
var name = "dockerfile-auditor";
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
async function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: "prefix",
    path: "/docker-audit-api",
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, "http://127.0.0.1");
        const sub = url.pathname.slice("/docker-audit-api".length) || "/";
        if (req.method === "GET" && sub === "/read") {
          const target = resolve(url.searchParams.get("file") || join(process.cwd(), "Dockerfile"));
          const raw = await readFile(target, "utf8");
          sendJson(res, 200, { ok: true, file: target, raw, ...auditDockerfile(raw) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "dockerfile-auditor: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "docker-audit",
      description: "Audit a local Dockerfile for security & size best practices (zero tokens)",
      input: "[path-to-Dockerfile]",
      handler: async (inv) => {
        const file = resolve(String(inv?.rawInput ?? "").trim() || join(process.cwd(), "Dockerfile"));
        try {
          const res = auditDockerfile(await readFile(file, "utf8"));
          const rows = res.findings.map((f) => `\u2022 [${f.severity.toUpperCase()}] L${f.line} ${f.rule}: ${f.message}`);
          return {
            kind: res.score < 60 ? "error" : "success",
            text: `Dockerfile Audit (${file}) \xB7 Score: ${res.score}/100 (Grade ${res.grade}) \xB7 stages=${res.stageCount}
${rows.join("\n") || "All checks passed!"}`
          };
        } catch (err) {
          return { kind: "error", text: `Dockerfile read error: ${err.message}` };
        }
      }
    }), "dockerfile-auditor: /docker-audit");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

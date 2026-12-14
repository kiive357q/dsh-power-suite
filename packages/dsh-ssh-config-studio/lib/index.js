// src/index.mjs
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

// src/ssh-core.mjs
function auditSshConfig(rawText) {
  const lines = String(rawText ?? "").split(/\r?\n/);
  const hosts = [];
  const findings = [];
  const seenAliases = /* @__PURE__ */ new Set();
  let cur = null;
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const m = /^([A-Za-z0-9_-]+)(?:\s+|\s*=\s*)(.+)$/.exec(trimmed);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const val = m[2].replace(/\s+#.*$/, "").trim();
    const lineNo = i + 1;
    if (key === "host") {
      const aliases = val.split(/\s+/).filter(Boolean);
      for (const a of aliases) {
        if (a !== "*" && seenAliases.has(a)) {
          findings.push({ severity: "warn", rule: "SSH_DUP_HOST", line: lineNo, message: `Duplicate Host alias "${a}".` });
        }
        seenAliases.add(a);
      }
      cur = { host: val, line: lineNo, options: {} };
      hosts.push(cur);
      continue;
    }
    if (!cur) {
      cur = { host: "(global)", line: lineNo, options: {} };
      hosts.push(cur);
    }
    cur.options[key] = val;
    if (key === "stricthostkeychecking" && val.toLowerCase() === "no") {
      findings.push({ severity: "error", rule: "SSH_NO_HOST_VERIFY", line: lineNo, message: `Host "${cur.host}" disables StrictHostKeyChecking (MITM risk; prefer "accept-new" or "yes").` });
    }
    if (key === "forwardagent" && val.toLowerCase() === "yes" && cur.host.includes("*")) {
      findings.push({ severity: "error", rule: "SSH_WILDCARD_AGENT_FWD", line: lineNo, message: `Wildcard Host "${cur.host}" enables ForwardAgent yes (agent hijacking risk).` });
    }
    if (key === "passwordauthentication" && val.toLowerCase() === "yes") {
      findings.push({ severity: "warn", rule: "SSH_PASSWORD_AUTH", line: lineNo, message: `Host "${cur.host}" enables PasswordAuthentication (prefer SSH keys).` });
    }
    if (key === "user" && val.toLowerCase() === "root") {
      findings.push({ severity: "info", rule: "SSH_ROOT_USER", line: lineNo, message: `Host "${cur.host}" connects directly as root.` });
    }
  }
  let score = 100;
  for (const f of findings) {
    if (f.severity === "error") score -= 28;
    else if (f.severity === "warn") score -= 12;
    else score -= 4;
  }
  return {
    score: Math.max(0, score),
    hostCount: hosts.length,
    hosts,
    findings
  };
}
function buildSshTunnelCmd({ localPort = 8080, target = "127.0.0.1:5432", jumpHost = "bastion", bindAll = false } = {}) {
  const bind = bindAll ? "0.0.0.0" : "127.0.0.1";
  const port = Math.max(1, Math.min(65535, Number(localPort) || 8080));
  const cleanTarget = String(target || "127.0.0.1:5432").trim().replace(/\s+/g, "");
  const cleanJump = String(jumpHost || "bastion").trim().replace(/\s+/g, "");
  return `ssh -N -o ExitOnForwardFailure=yes -o ServerAliveInterval=30 -L ${bind}:${port}:${cleanTarget} ${cleanJump}`;
}

// src/index.mjs
var name = "ssh-config-studio";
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
    path: "/ssh-studio-api",
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, "http://127.0.0.1").pathname.slice("/ssh-studio-api".length) || "/";
        if (req.method === "POST" && sub === "/audit") {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, ...auditSshConfig(body.config ?? "") });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "ssh-config-studio: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "ssh-audit",
      description: "Audit a local OpenSSH config file for MITM, ForwardAgent & duplicate alias issues (zero tokens)",
      input: "<ssh-config-file>",
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? "").trim();
        if (!file) return { kind: "error", text: "Usage: /ssh-audit <path-to-ssh-config>" };
        try {
          const raw = await readFile(resolve(file), "utf8");
          const r = auditSshConfig(raw);
          const lines = [
            `SSH Config Score: ${r.score}/100 | Host Blocks: ${r.hostCount} | Findings: ${r.findings.length}`,
            ...r.findings.slice(0, 15).map((f) => `  [${f.severity.toUpperCase()}] L${f.line} ${f.rule}: ${f.message}`)
          ];
          return { kind: r.findings.some((f) => f.severity === "error") ? "error" : "success", text: lines.join("\n") };
        } catch (err) {
          return { kind: "error", text: `SSH audit error: ${err.message}` };
        }
      }
    }), "ssh-config-studio: /ssh-audit");
    cmdCtx.effect(() => commands.register({
      name: "ssh-tunnel",
      description: "Generate a safe keepalive SSH local port-forwarding command offline (zero tokens)",
      input: "<localPort> <targetHost:port> <jumpHost>",
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? "").trim().split(/\s+/).filter(Boolean);
        if (parts.length < 3) return { kind: "error", text: "Usage: /ssh-tunnel 15432 127.0.0.1:5432 prod-bastion" };
        return { kind: "success", text: buildSshTunnelCmd({ localPort: parts[0], target: parts[1], jumpHost: parts[2] }) };
      }
    }), "ssh-config-studio: /ssh-tunnel");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

// src/index.mjs
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

// src/compose-core.mjs
function stripQuotes(s) {
  return String(s ?? "").trim().replace(/^["']|["']$/g, "");
}
function extractHostPort(spec) {
  const clean = stripQuotes(spec).split("/")[0];
  const parts = clean.split(":");
  if (parts.length === 2) return parts[0];
  if (parts.length === 3) return `${parts[0]}:${parts[1]}`;
  return null;
}
function auditComposeYaml(rawYaml) {
  const lines = String(rawYaml ?? "").split(/\r?\n/);
  const services = [];
  let inServices = false;
  let svcIndent = null;
  let curSvc = null;
  let curProp = null;
  let propIndent = null;
  for (const raw of lines) {
    if (!raw.trim() || /^\s*#/.test(raw)) continue;
    const indent = raw.match(/^ */)[0].length;
    const trimmed = raw.trim();
    if (indent === 0) {
      inServices = /^services\s*:/.test(trimmed);
      curSvc = null;
      curProp = null;
      svcIndent = null;
      continue;
    }
    if (!inServices) continue;
    if (svcIndent === null) svcIndent = indent;
    if (indent === svcIndent && /^([A-Za-z0-9_.-]+)\s*:/.test(trimmed)) {
      const name2 = trimmed.split(":")[0].trim();
      curSvc = {
        name: name2,
        image: "",
        build: false,
        ports: [],
        dependsOn: [],
        volumes: [],
        restart: "",
        privileged: false,
        networkMode: ""
      };
      services.push(curSvc);
      curProp = null;
      propIndent = null;
      continue;
    }
    if (!curSvc) continue;
    if (propIndent === null || indent <= propIndent) {
      const kv = /^([A-Za-z0-9_-]+)\s*:\s*(.*)$/.exec(trimmed);
      if (kv) {
        propIndent = indent;
        curProp = kv[1];
        const val = stripQuotes(kv[2].replace(/\s+#.*$/, ""));
        if (curProp === "image" && val) curSvc.image = val;
        else if (curProp === "build") curSvc.build = true;
        else if (curProp === "restart" && val) curSvc.restart = val;
        else if (curProp === "privileged" && val.toLowerCase() === "true") curSvc.privileged = true;
        else if (curProp === "network_mode" && val) curSvc.networkMode = val;
        continue;
      }
    }
    if (curProp === "ports" && trimmed.startsWith("-")) {
      curSvc.ports.push(stripQuotes(trimmed.slice(1).trim()));
    } else if (curProp === "volumes" && trimmed.startsWith("-")) {
      curSvc.volumes.push(stripQuotes(trimmed.slice(1).trim()));
    } else if (curProp === "depends_on") {
      if (trimmed.startsWith("-")) {
        curSvc.dependsOn.push(stripQuotes(trimmed.slice(1).trim()));
      } else if (/^([A-Za-z0-9_.-]+)\s*:/.test(trimmed)) {
        const dep = trimmed.split(":")[0].trim();
        if (dep !== "condition" && dep !== "restart" && dep !== "required") curSvc.dependsOn.push(dep);
      }
    }
  }
  const findings = [];
  const svcNames = new Set(services.map((s) => s.name));
  const hostPortOwners = /* @__PURE__ */ new Map();
  for (const s of services) {
    if (s.privileged) {
      findings.push({ severity: "error", rule: "COMPOSE_PRIVILEGED", service: s.name, message: `Service "${s.name}" runs with privileged: true.` });
    }
    if (s.volumes.some((v) => v.includes("/var/run/docker.sock"))) {
      findings.push({ severity: "error", rule: "COMPOSE_DOCKER_SOCK", service: s.name, message: `Service "${s.name}" mounts /var/run/docker.sock (host root equivalent).` });
    }
    if (s.networkMode === "host") {
      findings.push({ severity: "warn", rule: "COMPOSE_HOST_NET", service: s.name, message: `Service "${s.name}" uses network_mode: host.` });
    }
    if (s.image && (/:latest$/i.test(s.image) || !s.image.includes(":") && !s.image.includes("@sha256:"))) {
      findings.push({ severity: "warn", rule: "COMPOSE_LATEST_TAG", service: s.name, message: `Service "${s.name}" uses mutable image tag "${s.image}".` });
    }
    if (!s.restart) {
      findings.push({ severity: "info", rule: "COMPOSE_NO_RESTART", service: s.name, message: `Service "${s.name}" omits an explicit restart policy.` });
    }
    for (const dep of s.dependsOn) {
      if (!svcNames.has(dep)) {
        findings.push({ severity: "error", rule: "COMPOSE_MISSING_DEP", service: s.name, message: `Service "${s.name}" depends_on undefined service "${dep}".` });
      }
    }
    for (const p of s.ports) {
      const hp = extractHostPort(p);
      if (!hp) continue;
      const normalized = hp.includes(":") ? hp : `0.0.0.0:${hp}`;
      if (hostPortOwners.has(normalized)) {
        findings.push({
          severity: "error",
          rule: "COMPOSE_PORT_COLLISION",
          service: s.name,
          message: `Host port collision on ${normalized} between "${hostPortOwners.get(normalized)}" and "${s.name}".`
        });
      } else {
        hostPortOwners.set(normalized, s.name);
      }
    }
  }
  const graph = new Map(services.map((s) => [s.name, s.dependsOn]));
  const state = /* @__PURE__ */ new Map();
  function dfs(node, path) {
    state.set(node, 1);
    for (const next of graph.get(node) || []) {
      if (!graph.has(next)) continue;
      if (state.get(next) === 1) {
        findings.push({
          severity: "error",
          rule: "COMPOSE_DEPENDS_CYCLE",
          service: node,
          message: `Circular depends_on cycle detected: ${[...path, next].join(" -> ")}.`
        });
      } else if (!state.get(next)) {
        dfs(next, [...path, next]);
      }
    }
    state.set(node, 2);
  }
  for (const s of services) {
    if (!state.get(s.name)) dfs(s.name, [s.name]);
  }
  let score = 100;
  for (const f of findings) {
    if (f.severity === "error") score -= 24;
    else if (f.severity === "warn") score -= 10;
    else score -= 4;
  }
  score = Math.max(0, score);
  const topology = services.map((s) => {
    const portTag = s.ports.length ? ` [${s.ports.join(", ")}]` : "";
    const depsTag = s.dependsOn.length ? ` \u2500\u2500\u25B6 ${s.dependsOn.join(", ")}` : "";
    return `\u2022 ${s.name}${portTag}${depsTag}`;
  }).join("\n");
  return {
    score,
    serviceCount: services.length,
    services,
    findings,
    topology,
    counts: {
      error: findings.filter((f) => f.severity === "error").length,
      warn: findings.filter((f) => f.severity === "warn").length,
      info: findings.filter((f) => f.severity === "info").length
    }
  };
}

// src/index.mjs
var name = "docker-compose-auditor";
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
    path: "/compose-audit-api",
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, "http://127.0.0.1").pathname.slice("/compose-audit-api".length) || "/";
        if (req.method === "POST" && sub === "/audit") {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, ...auditComposeYaml(body.yaml ?? "") });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "docker-compose-auditor: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "compose-audit",
      description: "Audit a local docker-compose.yml for port collisions, depends_on cycles & security risks (zero tokens)",
      input: "<docker-compose.yml>",
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? "").trim() || "docker-compose.yml";
        try {
          const yaml = await readFile(resolve(file), "utf8");
          const r = auditComposeYaml(yaml);
          const lines = [
            `Compose Audit: ${r.score}/100 | Services: ${r.serviceCount} | Errors: ${r.counts.error}, Warns: ${r.counts.warn}`
          ];
          if (r.topology) lines.push("Topology:", r.topology);
          for (const f of r.findings.slice(0, 15)) {
            lines.push(`  [${f.severity.toUpperCase()}] ${f.rule}: ${f.message}`);
          }
          return { kind: r.counts.error > 0 ? "error" : "success", text: lines.join("\n") };
        } catch (err) {
          return { kind: "error", text: `Compose audit error: ${err.message}` };
        }
      }
    }), "docker-compose-auditor: /compose-audit");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

// Offline Docker Compose parser, port-collision/cycle detector & security auditor

function stripQuotes(s) {
  return String(s ?? '').trim().replace(/^["']|["']$/g, '');
}

function extractHostPort(spec) {
  const clean = stripQuotes(spec).split('/')[0];
  const parts = clean.split(':');
  if (parts.length === 2) return parts[0];
  if (parts.length === 3) return `${parts[0]}:${parts[1]}`;
  return null;
}

export function auditComposeYaml(rawYaml) {
  const lines = String(rawYaml ?? '').split(/\r?\n/);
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
      const name = trimmed.split(':')[0].trim();
      curSvc = {
        name,
        image: '',
        build: false,
        ports: [],
        dependsOn: [],
        volumes: [],
        restart: '',
        privileged: false,
        networkMode: '',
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
        const val = stripQuotes(kv[2].replace(/\s+#.*$/, ''));
        if (curProp === 'image' && val) curSvc.image = val;
        else if (curProp === 'build') curSvc.build = true;
        else if (curProp === 'restart' && val) curSvc.restart = val;
        else if (curProp === 'privileged' && val.toLowerCase() === 'true') curSvc.privileged = true;
        else if (curProp === 'network_mode' && val) curSvc.networkMode = val;
        continue;
      }
    }

    if (curProp === 'ports' && trimmed.startsWith('-')) {
      curSvc.ports.push(stripQuotes(trimmed.slice(1).trim()));
    } else if (curProp === 'volumes' && trimmed.startsWith('-')) {
      curSvc.volumes.push(stripQuotes(trimmed.slice(1).trim()));
    } else if (curProp === 'depends_on') {
      if (trimmed.startsWith('-')) {
        curSvc.dependsOn.push(stripQuotes(trimmed.slice(1).trim()));
      } else if (/^([A-Za-z0-9_.-]+)\s*:/.test(trimmed)) {
        const dep = trimmed.split(':')[0].trim();
        if (dep !== 'condition' && dep !== 'restart' && dep !== 'required') curSvc.dependsOn.push(dep);
      }
    }
  }

  const findings = [];
  const svcNames = new Set(services.map((s) => s.name));
  const hostPortOwners = new Map();

  for (const s of services) {
    if (s.privileged) {
      findings.push({ severity: 'error', rule: 'COMPOSE_PRIVILEGED', service: s.name, message: `Service "${s.name}" runs with privileged: true.` });
    }
    if (s.volumes.some((v) => v.includes('/var/run/docker.sock'))) {
      findings.push({ severity: 'error', rule: 'COMPOSE_DOCKER_SOCK', service: s.name, message: `Service "${s.name}" mounts /var/run/docker.sock (host root equivalent).` });
    }
    if (s.networkMode === 'host') {
      findings.push({ severity: 'warn', rule: 'COMPOSE_HOST_NET', service: s.name, message: `Service "${s.name}" uses network_mode: host.` });
    }
    if (s.image && (/:latest$/i.test(s.image) || (!s.image.includes(':') && !s.image.includes('@sha256:')))) {
      findings.push({ severity: 'warn', rule: 'COMPOSE_LATEST_TAG', service: s.name, message: `Service "${s.name}" uses mutable image tag "${s.image}".` });
    }
    if (!s.restart) {
      findings.push({ severity: 'info', rule: 'COMPOSE_NO_RESTART', service: s.name, message: `Service "${s.name}" omits an explicit restart policy.` });
    }
    for (const dep of s.dependsOn) {
      if (!svcNames.has(dep)) {
        findings.push({ severity: 'error', rule: 'COMPOSE_MISSING_DEP', service: s.name, message: `Service "${s.name}" depends_on undefined service "${dep}".` });
      }
    }
    for (const p of s.ports) {
      const hp = extractHostPort(p);
      if (!hp) continue;
      const normalized = hp.includes(':') ? hp : `0.0.0.0:${hp}`;
      if (hostPortOwners.has(normalized)) {
        findings.push({
          severity: 'error',
          rule: 'COMPOSE_PORT_COLLISION',
          service: s.name,
          message: `Host port collision on ${normalized} between "${hostPortOwners.get(normalized)}" and "${s.name}".`,
        });
      } else {
        hostPortOwners.set(normalized, s.name);
      }
    }
  }

  // Detect circular depends_on
  const graph = new Map(services.map((s) => [s.name, s.dependsOn]));
  const state = new Map(); // 0=unvisited, 1=visiting, 2=done
  function dfs(node, path) {
    state.set(node, 1);
    for (const next of graph.get(node) || []) {
      if (!graph.has(next)) continue;
      if (state.get(next) === 1) {
        findings.push({
          severity: 'error',
          rule: 'COMPOSE_DEPENDS_CYCLE',
          service: node,
          message: `Circular depends_on cycle detected: ${[...path, next].join(' -> ')}.`,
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
    if (f.severity === 'error') score -= 24;
    else if (f.severity === 'warn') score -= 10;
    else score -= 4;
  }
  score = Math.max(0, score);

  const topology = services.map((s) => {
    const portTag = s.ports.length ? ` [${s.ports.join(', ')}]` : '';
    const depsTag = s.dependsOn.length ? ` ──▶ ${s.dependsOn.join(', ')}` : '';
    return `• ${s.name}${portTag}${depsTag}`;
  }).join('\n');

  return {
    score,
    serviceCount: services.length,
    services,
    findings,
    topology,
    counts: {
      error: findings.filter((f) => f.severity === 'error').length,
      warn: findings.filter((f) => f.severity === 'warn').length,
      info: findings.filter((f) => f.severity === 'info').length,
    },
  };
}

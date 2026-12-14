// src/semver-core.mjs
var SEMVER_RE = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;
function parseSemver(input) {
  const s = String(input ?? "").trim();
  const m = SEMVER_RE.exec(s);
  if (!m) return null;
  const prerelease = m[4] ? m[4].split(".").map((id) => /^\d+$/.test(id) ? Number(id) : id) : [];
  return {
    raw: s,
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    prerelease,
    build: m[5] ? m[5].split(".") : [],
    version: `${Number(m[1])}.${Number(m[2])}.${Number(m[3])}${m[4] ? `-${m[4]}` : ""}`
  };
}
function compareSemver(aIn, bIn) {
  const a = typeof aIn === "string" ? parseSemver(aIn) : aIn;
  const b = typeof bIn === "string" ? parseSemver(bIn) : bIn;
  if (!a || !b) throw new Error("Invalid SemVer version in comparison");
  if (a.major !== b.major) return a.major > b.major ? 1 : -1;
  if (a.minor !== b.minor) return a.minor > b.minor ? 1 : -1;
  if (a.patch !== b.patch) return a.patch > b.patch ? 1 : -1;
  const ap = a.prerelease;
  const bp = b.prerelease;
  if (!ap.length && !bp.length) return 0;
  if (!ap.length) return 1;
  if (!bp.length) return -1;
  const len = Math.max(ap.length, bp.length);
  for (let i = 0; i < len; i++) {
    if (i >= ap.length) return -1;
    if (i >= bp.length) return 1;
    const ai = ap[i];
    const bi = bp[i];
    if (ai === bi) continue;
    const aNum = typeof ai === "number";
    const bNum = typeof bi === "number";
    if (aNum && bNum) return ai > bi ? 1 : -1;
    if (aNum) return -1;
    if (bNum) return 1;
    return ai > bi ? 1 : -1;
  }
  return 0;
}
function parsePartial(str) {
  const clean = str.trim().replace(/^v/, "");
  const [mainPart, preBuild] = clean.split("-", 2);
  const pre = preBuild ? preBuild.split("+", 1)[0] : "";
  const segs = mainPart.split(".");
  const isWild = (x) => !x || x === "*" || x === "x" || x === "X";
  const major = isWild(segs[0]) ? null : Number(segs[0]);
  const minor = isWild(segs[1]) ? null : Number(segs[1]);
  const patch = isWild(segs[2]) ? null : Number(segs[2]);
  if ([major, minor, patch].some((n) => n !== null && (Number.isNaN(n) || n < 0))) return null;
  return { major, minor, patch, pre };
}
function expandToken(tok) {
  if (!tok || tok === "*" || tok === "x" || tok === "X") return [{ op: ">=", ver: parseSemver("0.0.0") }];
  const caret = /^\^(.+)$/.exec(tok);
  if (caret) {
    const p2 = parsePartial(caret[1]);
    if (!p2 || p2.major === null) return null;
    const low = parseSemver(`${p2.major}.${p2.minor ?? 0}.${p2.patch ?? 0}${p2.pre ? `-${p2.pre}` : ""}`);
    let high;
    if (p2.major > 0) high = parseSemver(`${p2.major + 1}.0.0-0`);
    else if ((p2.minor ?? 0) > 0) high = parseSemver(`0.${(p2.minor ?? 0) + 1}.0-0`);
    else if (p2.minor === null) high = parseSemver("1.0.0-0");
    else if (p2.patch === null) high = parseSemver("0.1.0-0");
    else high = parseSemver(`0.0.${p2.patch + 1}-0`);
    return [{ op: ">=", ver: low }, { op: "<", ver: high }];
  }
  const tilde = /^~(.+)$/.exec(tok);
  if (tilde) {
    const p2 = parsePartial(tilde[1]);
    if (!p2 || p2.major === null) return null;
    const low = parseSemver(`${p2.major}.${p2.minor ?? 0}.${p2.patch ?? 0}${p2.pre ? `-${p2.pre}` : ""}`);
    const high = p2.minor === null ? parseSemver(`${p2.major + 1}.0.0-0`) : parseSemver(`${p2.major}.${p2.minor + 1}.0-0`);
    return [{ op: ">=", ver: low }, { op: "<", ver: high }];
  }
  const cmp = /^(>=|<=|>|<|=)?(.+)$/.exec(tok);
  if (!cmp) return null;
  const op = cmp[1] || "=";
  const p = parsePartial(cmp[2]);
  if (!p) return null;
  if (op === "=" && (p.major === null || p.minor === null || p.patch === null)) {
    if (p.major === null) return [{ op: ">=", ver: parseSemver("0.0.0") }];
    if (p.minor === null) {
      return [
        { op: ">=", ver: parseSemver(`${p.major}.0.0`) },
        { op: "<", ver: parseSemver(`${p.major + 1}.0.0-0`) }
      ];
    }
    return [
      { op: ">=", ver: parseSemver(`${p.major}.${p.minor}.0`) },
      { op: "<", ver: parseSemver(`${p.major}.${p.minor + 1}.0-0`) }
    ];
  }
  const ver = parseSemver(`${p.major ?? 0}.${p.minor ?? 0}.${p.patch ?? 0}${p.pre ? `-${p.pre}` : ""}`);
  return ver ? [{ op, ver }] : null;
}
function parseBranch(branchStr) {
  const s = branchStr.trim();
  const hyphen = /^([^\s]+)\s+-\s+([^\s]+)$/.exec(s);
  if (hyphen) {
    const lo = parsePartial(hyphen[1]);
    const hi = parsePartial(hyphen[2]);
    if (!lo || !hi || lo.major === null || hi.major === null) return null;
    const low = parseSemver(`${lo.major}.${lo.minor ?? 0}.${lo.patch ?? 0}${lo.pre ? `-${lo.pre}` : ""}`);
    if (hi.minor === null) return [{ op: ">=", ver: low }, { op: "<", ver: parseSemver(`${hi.major + 1}.0.0-0`) }];
    if (hi.patch === null) return [{ op: ">=", ver: low }, { op: "<", ver: parseSemver(`${hi.major}.${hi.minor + 1}.0-0`) }];
    return [{ op: ">=", ver: low }, { op: "<=", ver: parseSemver(`${hi.major}.${hi.minor}.${hi.patch}${hi.pre ? `-${hi.pre}` : ""}`) }];
  }
  const tokens = s.replace(/(>=|<=|>|<|=|\^|~)\s+/g, "$1").split(/\s+/).filter(Boolean);
  const comps = [];
  for (const t of tokens) {
    const ex = expandToken(t);
    if (!ex) return null;
    comps.push(...ex);
  }
  return comps;
}
function testComp(v, c) {
  const d = compareSemver(v, c.ver);
  if (c.op === "=") return d === 0;
  if (c.op === ">") return d > 0;
  if (c.op === ">=") return d >= 0;
  if (c.op === "<") return d < 0;
  if (c.op === "<=") return d <= 0;
  return false;
}
function satisfiesSemver(versionStr, rangeStr, { includePrerelease = false } = {}) {
  const v = parseSemver(versionStr);
  if (!v) return false;
  const branches = String(rangeStr ?? "*").split("||").map((b) => b.trim()).filter(Boolean);
  if (!branches.length) return true;
  for (const b of branches) {
    const comps = parseBranch(b);
    if (!comps) continue;
    const allMatch = comps.every((c) => testComp(v, c));
    if (!allMatch) continue;
    if (v.prerelease.length && !includePrerelease) {
      const tupleAllowed = comps.some(
        (c) => c.ver.prerelease.length > 0 && c.ver.major === v.major && c.ver.minor === v.minor && c.ver.patch === v.patch
      );
      if (!tupleAllowed) continue;
    }
    return true;
  }
  return false;
}
function evaluateVersions(versionsList, rangeStr, opts = {}) {
  const parsed = [];
  const invalid = [];
  for (const raw of versionsList) {
    const s = String(raw ?? "").trim();
    if (!s) continue;
    const p = parseSemver(s);
    if (!p) invalid.push(s);
    else parsed.push(p);
  }
  parsed.sort((a, b) => compareSemver(b, a));
  const rows = parsed.map((p) => ({
    version: p.version,
    raw: p.raw,
    prerelease: p.prerelease.length > 0,
    matches: satisfiesSemver(p.version, rangeStr, opts)
  }));
  const maxSatisfying = rows.find((r) => r.matches)?.version ?? null;
  return { range: rangeStr, rows, invalid, maxSatisfying, matchedCount: rows.filter((r) => r.matches).length };
}
function computeBumps(versionStr) {
  const p = parseSemver(versionStr);
  if (!p) return null;
  return {
    current: p.version,
    patch: `${p.major}.${p.minor}.${p.patch + 1}`,
    minor: `${p.major}.${p.minor + 1}.0`,
    major: `${p.major + 1}.0.0`,
    prerelease: p.prerelease.length ? `${p.major}.${p.minor}.${p.patch}` : `${p.major}.${p.minor}.${p.patch + 1}-rc.1`
  };
}

// src/index.mjs
var name = "semver-range-lab";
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
async function readJsonBody(req, maxBytes = 64 * 1024) {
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
    path: "/semver-lab-api",
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, "http://127.0.0.1").pathname.slice("/semver-lab-api".length) || "/";
        if (req.method === "POST" && sub === "/eval") {
          const body = await readJsonBody(req);
          const result = evaluateVersions(body.versions ?? [], body.range ?? "*", {
            includePrerelease: Boolean(body.includePrerelease)
          });
          sendJson(res, 200, { ok: true, ...result });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "semver-range-lab: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "semver-check",
      description: "Check if a SemVer 2.0.0 version satisfies a range expression offline (zero tokens)",
      input: "<version> <range>",
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? "").trim();
        const sp = raw.search(/\s/);
        if (sp === -1) return { kind: "error", text: "Usage: /semver-check <version> <range>" };
        const ver = raw.slice(0, sp).trim();
        const range = raw.slice(sp + 1).trim();
        const parsed = parseSemver(ver);
        if (!parsed) return { kind: "error", text: `Invalid SemVer: ${ver}` };
        const ok = satisfiesSemver(parsed.version, range);
        const bumps = computeBumps(parsed.version);
        return {
          kind: ok ? "success" : "error",
          text: `${parsed.version} ${ok ? "SATISFIES" : "DOES NOT SATISFY"} "${range}"
Next bumps: patch=${bumps.patch}, minor=${bumps.minor}, major=${bumps.major}`
        };
      }
    }), "semver-range-lab: /semver-check");
    cmdCtx.effect(() => commands.register({
      name: "semver-sort",
      description: "Sort a space/comma-separated list of SemVer 2.0.0 versions descending (zero tokens)",
      input: "<v1> <v2> [v3 ...]",
      handler: async (inv) => {
        const list = String(inv?.rawInput ?? "").split(/[\s,]+/).filter(Boolean);
        if (!list.length) return { kind: "error", text: "Usage: /semver-sort 1.0.0-rc.1 1.0.0 0.9.5" };
        const valid = [];
        const bad = [];
        for (const v of list) {
          const p = parseSemver(v);
          if (p) valid.push(p);
          else bad.push(v);
        }
        valid.sort((a, b) => compareSemver(b, a));
        const out = [
          `Sorted (${valid.length} valid, desc): ${valid.map((v) => v.version).join(" > ")}`
        ];
        if (bad.length) out.push(`Invalid skipped: ${bad.join(", ")}`);
        return { kind: valid.length ? "success" : "error", text: out.join("\n") };
      }
    }), "semver-range-lab: /semver-sort");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

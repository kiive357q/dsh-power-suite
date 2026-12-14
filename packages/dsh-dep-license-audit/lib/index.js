// src/license-core.mjs
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
function classifyLicense(rawLic) {
  const lic = typeof rawLic === "object" && rawLic !== null ? String(rawLic.type || "UNKNOWN") : String(rawLic || "UNKNOWN").trim() || "UNKNOWN";
  const u = lic.toUpperCase();
  if (/^(MIT|ISC|BSD|APACHE-2\.0|APACHE 2\.0|0BSD|UNLICENSE|CC0-1\.0|ZLIB|BLUEOAK-1\.0\.0)/.test(u) || /\bMIT\b|\bISC\b|\bAPACHE-2\.0\b|\bBSD-/.test(u)) {
    return { license: lic, risk: "permissive" };
  }
  if (/\b(?:AGPL|GPL|SSPL)\b/.test(u)) {
    return { license: lic, risk: "strong_copyleft" };
  }
  if (/\b(?:LGPL|MPL|EPL|CDDL|EUPL)\b/.test(u)) {
    return { license: lic, risk: "weak_copyleft" };
  }
  return { license: lic, risk: "review" };
}
async function auditWorkspaceLicenses(cwd) {
  const root = resolve(String(cwd || process.cwd()));
  const pkgPath = join(root, "package.json");
  if (!existsSync(pkgPath)) {
    throw new Error(`No package.json found in ${root}`);
  }
  const pkg = JSON.parse(await readFile(pkgPath, "utf8"));
  const deps = [
    ...Object.entries(pkg.dependencies || {}).map(([name2, spec]) => ({ name: name2, spec, scope: "prod" })),
    ...Object.entries(pkg.devDependencies || {}).map(([name2, spec]) => ({ name: name2, spec, scope: "dev" }))
  ];
  const items = [];
  const countsByRisk = { permissive: 0, weak_copyleft: 0, strong_copyleft: 0, review: 0 };
  const countsByLicense = {};
  for (const dep of deps) {
    let installedVersion = null;
    let rawLicense = "UNKNOWN";
    const depPkgPath = join(root, "node_modules", ...dep.name.split("/"), "package.json");
    if (existsSync(depPkgPath)) {
      try {
        const dp = JSON.parse(await readFile(depPkgPath, "utf8"));
        installedVersion = dp.version || null;
        rawLicense = dp.license || (Array.isArray(dp.licenses) ? dp.licenses.map((l) => l.type || l).join(" OR ") : "UNKNOWN");
      } catch {
      }
    }
    const cls = classifyLicense(rawLicense);
    countsByRisk[cls.risk] += 1;
    countsByLicense[cls.license] = (countsByLicense[cls.license] || 0) + 1;
    items.push({
      name: dep.name,
      spec: dep.spec,
      scope: dep.scope,
      installedVersion,
      license: cls.license,
      risk: cls.risk
    });
  }
  const mdLines = [
    `# Dependency License Audit (${pkg.name || "project"}@${pkg.version || "0.0.0"})`,
    `- **Project License**: ${pkg.license || "UNSPECIFIED"}`,
    `- **Total Direct Dependencies**: ${items.length} (Permissive: ${countsByRisk.permissive}, Weak Copyleft: ${countsByRisk.weak_copyleft}, Strong Copyleft: ${countsByRisk.strong_copyleft}, Review/Unknown: ${countsByRisk.review})`,
    "",
    "| Package | Scope | Version | License | Risk |",
    "| --- | --- | --- | --- | --- |",
    ...items.map((it) => `| ${it.name} | ${it.scope} | ${it.installedVersion || it.spec} | ${it.license} | ${it.risk} |`)
  ];
  return {
    ok: true,
    root,
    projectName: pkg.name || "(unnamed)",
    projectLicense: pkg.license || "UNSPECIFIED",
    total: items.length,
    countsByRisk,
    countsByLicense,
    items,
    markdown: mdLines.join("\n") + "\n"
  };
}

// src/index.mjs
var name = "dep-license-audit";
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
  const defaultCwd = () => process.env.DSH_LICENSE_CWD || process.cwd();
  ctx.effect(() => ctx.webServer.register({
    kind: "prefix",
    path: "/license-audit-api",
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, "http://127.0.0.1");
        const sub = url.pathname.slice("/license-audit-api".length) || "/";
        if (req.method === "GET" && sub === "/audit") {
          const cwd = url.searchParams.get("cwd") || defaultCwd();
          sendJson(res, 200, await auditWorkspaceLicenses(cwd));
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "dep-license-audit: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "license-audit",
      description: "Audit direct package.json dependencies & SPDX licenses offline (zero tokens)",
      input: "[workspace-dir]",
      handler: async (inv) => {
        const dir = String(inv?.rawInput ?? "").trim() || defaultCwd();
        try {
          const r = await auditWorkspaceLicenses(dir);
          return { kind: r.countsByRisk.strong_copyleft > 0 ? "error" : "success", text: r.markdown.slice(0, 3200) };
        } catch (err) {
          return { kind: "error", text: `License audit error: ${err.message}` };
        }
      }
    }), "dep-license-audit: /license-audit");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

// src/changelog-core.mjs
var CC_RE = /^([a-zA-Z]+)(?:\(([^)]+)\))?(!)?:\s*(.+)$/;
var SEMVER_RE = /^v?(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z.-]+)?$/;
var TYPE_GROUPS = Object.freeze({
  feat: "Features",
  fix: "Bug Fixes",
  perf: "Performance",
  refactor: "Refactoring",
  docs: "Documentation",
  test: "Tests",
  build: "Build & CI",
  ci: "Build & CI",
  chore: "Maintenance",
  style: "Maintenance"
});
function parseConventionalCommit(commit) {
  const subject = String(commit?.subject ?? commit ?? "").trim();
  const body = String(commit?.body ?? "");
  const m = CC_RE.exec(subject);
  const hasFooterBreak = /BREAKING[\s-]CHANGE\s*:/i.test(body);
  if (!m) {
    return {
      hash: commit?.hash || "",
      author: commit?.author || "",
      date: commit?.date || "",
      type: "other",
      scope: "",
      breaking: hasFooterBreak,
      description: subject,
      group: hasFooterBreak ? "Breaking Changes" : "Other Changes"
    };
  }
  const type = m[1].toLowerCase();
  const scope = (m[2] || "").trim();
  const breaking = Boolean(m[3]) || hasFooterBreak;
  const description = m[4].trim();
  return {
    hash: commit?.hash || "",
    author: commit?.author || "",
    date: commit?.date || "",
    type,
    scope,
    breaking,
    description,
    group: TYPE_GROUPS[type] || "Other Changes"
  };
}
function bumpSemver(currentTag, parsedCommits) {
  const clean = String(currentTag || "").trim();
  const m = SEMVER_RE.exec(clean);
  const prefix = clean.startsWith("v") || !clean ? "v" : "";
  let major = m ? Number(m[1]) : 0;
  let minor = m ? Number(m[2]) : 1;
  let patch = m ? Number(m[3]) : 0;
  const list = Array.isArray(parsedCommits) ? parsedCommits : [];
  const hasBreaking = list.some((c) => c.breaking);
  const hasFeat = list.some((c) => c.type === "feat");
  if (!m) {
    return {
      current: "none",
      bump: "initial",
      next: "v0.1.0",
      reason: "No existing semver tag found; defaulting to v0.1.0."
    };
  }
  if (hasBreaking) {
    if (major >= 1) {
      major += 1;
      minor = 0;
      patch = 0;
      return { current: clean, bump: "major", next: `${prefix}${major}.${minor}.${patch}`, reason: "Contains BREAKING CHANGE commit(s)." };
    }
    minor += 1;
    patch = 0;
    return { current: clean, bump: "minor (0.x breaking)", next: `${prefix}${major}.${minor}.${patch}`, reason: "Pre-1.0 breaking change bumps minor version." };
  }
  if (hasFeat) {
    minor += 1;
    patch = 0;
    return { current: clean, bump: "minor", next: `${prefix}${major}.${minor}.${patch}`, reason: "Contains feat commit(s)." };
  }
  patch += 1;
  return { current: clean, bump: "patch", next: `${prefix}${major}.${minor}.${patch}`, reason: "Bug fixes / maintenance commits only." };
}
function renderChangelogMarkdown({ version = "Unreleased", date, range = "", commits = [], includeChore = false } = {}) {
  const parsed = commits.map((c) => c.group ? c : parseConventionalCommit(c));
  const day = date || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const breaking = parsed.filter((c) => c.breaking);
  const byGroup = /* @__PURE__ */ new Map();
  for (const c of parsed) {
    if (!includeChore && (c.type === "chore" || c.type === "style" || c.type === "ci")) continue;
    if (!byGroup.has(c.group)) byGroup.set(c.group, []);
    byGroup.get(c.group).push(c);
  }
  const formatRow = (c) => {
    const scope = c.scope ? `**${c.scope}**: ` : "";
    const hash = c.hash ? ` (\`${c.hash}\`)` : "";
    return `- ${scope}${c.description}${hash}`;
  };
  const lines = [`## ${version} (${day})`];
  if (range) lines.push(`> Range: \`${range}\` \xB7 ${parsed.length} commit(s)`);
  lines.push("");
  if (breaking.length) {
    lines.push("### Breaking Changes");
    for (const c of breaking) lines.push(formatRow(c));
    lines.push("");
  }
  const order = ["Features", "Bug Fixes", "Performance", "Refactoring", "Documentation", "Tests", "Build & CI", "Maintenance", "Other Changes"];
  for (const heading of order) {
    const items = byGroup.get(heading);
    if (!items?.length) continue;
    lines.push(`### ${heading}`);
    for (const c of items) lines.push(formatRow(c));
    lines.push("");
  }
  if (lines.length <= 3) {
    lines.push("_No user-facing changes in this range._", "");
  }
  return lines.join("\n").trim() + "\n";
}

// src/git-commits.mjs
import { execFile } from "node:child_process";
import { resolve } from "node:path";
import { promisify } from "node:util";
var execFileAsync = promisify(execFile);
var SAFE_REF_RE = /^[0-9A-Za-z._/-]{1,80}$/;
async function runGit(cwd, args) {
  const { stdout, stderr } = await execFileAsync("git", args, {
    cwd,
    maxBuffer: 4 * 1024 * 1024,
    windowsHide: true
  });
  return { stdout, stderr };
}
async function listTags(cwd, limit = 20) {
  const root = resolve(String(cwd || process.cwd()));
  try {
    const { stdout } = await runGit(root, ["tag", "--sort=-creatordate"]);
    const tags = stdout.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).slice(0, limit);
    return { ok: true, root, tags };
  } catch (err) {
    return { ok: false, root, tags: [], error: err.message };
  }
}
async function generateRepoChangelog(cwd, { since = "", limit = 80, includeChore = false } = {}) {
  const root = resolve(String(cwd || process.cwd()));
  const tagRes = await listTags(root, 20);
  if (!tagRes.ok) throw new Error(tagRes.error || "Not a Git repository");
  let ref = String(since || "").trim();
  if (!ref && tagRes.tags.length > 0) ref = tagRes.tags[0];
  if (ref && (!SAFE_REF_RE.test(ref) || ref.startsWith("-"))) {
    throw new Error(`Invalid Git ref: ${ref}`);
  }
  const cap = Math.max(1, Math.min(200, Number(limit) || 80));
  const range = ref ? `${ref}..HEAD` : "HEAD";
  const recSep = "";
  const fldSep = "";
  const args = ["log", `-n${cap}`, `--pretty=format:%h${fldSep}%an${fldSep}%ad${fldSep}%s${fldSep}%b${recSep}`, "--date=short"];
  if (ref) args.push(range);
  const { stdout } = await runGit(root, args);
  const rawCommits = stdout.split(recSep).map((chunk) => chunk.trim()).filter(Boolean).map((chunk) => {
    const [hash, author, date, subject, body = ""] = chunk.split(fldSep);
    return parseConventionalCommit({ hash, author, date, subject, body });
  });
  const semver = bumpSemver(ref, rawCommits);
  const markdown = renderChangelogMarkdown({
    version: semver.next,
    range,
    commits: rawCommits,
    includeChore
  });
  return {
    ok: true,
    root,
    since: ref || null,
    range,
    tags: tagRes.tags,
    commitCount: rawCommits.length,
    semver,
    commits: rawCommits,
    markdown
  };
}

// src/index.mjs
var name = "changelog-gen";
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
  const defaultCwd = () => process.env.DSH_CHANGELOG_CWD || process.cwd();
  ctx.effect(() => ctx.webServer.register({
    kind: "prefix",
    path: "/changelog-api",
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, "http://127.0.0.1");
        const sub = url.pathname.slice("/changelog-api".length) || "/";
        const cwd = url.searchParams.get("cwd") || defaultCwd();
        if (req.method === "GET" && sub === "/tags") {
          sendJson(res, 200, await listTags(cwd));
          return;
        }
        if (req.method === "GET" && sub === "/generate") {
          const since = url.searchParams.get("since") || "";
          const limit = Number(url.searchParams.get("limit") || "80");
          const includeChore = url.searchParams.get("includeChore") === "1";
          sendJson(res, 200, await generateRepoChangelog(cwd, { since, limit, includeChore }));
          return;
        }
        if (req.method === "POST" && sub === "/preview") {
          const body = await readJsonBody(req);
          const lines = String(body.text || "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
          const commits = lines.map((subject) => parseConventionalCommit({ subject }));
          const semver = bumpSemver(body.currentVersion || "v0.1.0", commits);
          const markdown = renderChangelogMarkdown({
            version: body.targetVersion || semver.next,
            commits,
            includeChore: Boolean(body.includeChore)
          });
          sendJson(res, 200, { ok: true, semver, commitCount: commits.length, markdown });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "changelog-gen: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "changelog",
      description: "Generate grouped Conventional Commits Markdown changelog since last tag (zero tokens)",
      input: "[since-tag]",
      handler: async (inv) => {
        const since = String(inv?.rawInput ?? "").trim();
        try {
          const out = await generateRepoChangelog(defaultCwd(), { since });
          return { kind: "success", text: out.markdown };
        } catch (err) {
          return { kind: "error", text: `Changelog error: ${err.message}` };
        }
      }
    }), "changelog-gen: /changelog");
    cmdCtx.effect(() => commands.register({
      name: "next-version",
      description: "Recommend the next Semver version based on Conventional Commits since last tag (zero tokens)",
      handler: async () => {
        try {
          const out = await generateRepoChangelog(defaultCwd());
          return {
            kind: "success",
            text: `Current: ${out.semver.current} -> Recommended: ${out.semver.next} (${out.semver.bump}) \xB7 ${out.semver.reason} [${out.commitCount} commits]`
          };
        } catch (err) {
          return { kind: "error", text: `Next-version error: ${err.message}` };
        }
      }
    }), "changelog-gen: /next-version");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

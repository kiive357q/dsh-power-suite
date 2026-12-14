// src/index.mjs
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";

// src/tasks-core.mjs
function parsePackageJsonScripts(jsonText) {
  try {
    const obj = JSON.parse(String(jsonText ?? "{}"));
    const scripts = obj?.scripts;
    if (!scripts || typeof scripts !== "object") return [];
    return Object.entries(scripts).map(([name2, cmd]) => ({
      source: "package.json",
      name: name2,
      run: `npm run ${name2}`,
      detail: String(cmd),
      deps: []
    }));
  } catch {
    return [];
  }
}
function parseMakefileTargets(makefileText) {
  const tasks = [];
  const lines = String(makefileText ?? "").split(/\r?\n/);
  const seen = /* @__PURE__ */ new Set();
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    if (!ln || ln.startsWith("	") || ln.startsWith(" ") || ln.startsWith("#")) continue;
    const m = /^([A-Za-z0-9_./-]+)\s*:(?![=])\s*([^#\n]*)(?:##\s*(.*))?$/.exec(ln);
    if (!m) continue;
    const target = m[1];
    if (target.startsWith(".") || seen.has(target)) continue;
    seen.add(target);
    const deps = m[2].trim() ? m[2].trim().split(/\s+/).filter(Boolean) : [];
    const doc = (m[3] || "").trim();
    tasks.push({
      source: "Makefile",
      name: target,
      run: `make ${target}`,
      detail: doc || (deps.length ? `deps: ${deps.join(", ")}` : "Makefile target"),
      deps
    });
  }
  return tasks;
}
function parseJustfileRecipes(justText) {
  const tasks = [];
  const lines = String(justText ?? "").split(/\r?\n/);
  let lastComment = "";
  for (const ln of lines) {
    if (/^\s*#/.test(ln)) {
      lastComment = ln.replace(/^\s*#\s?/, "").trim();
      continue;
    }
    if (!ln.trim()) {
      lastComment = "";
      continue;
    }
    const m = /^([a-zA-Z_][a-zA-Z0-9_-]*)(?:\s+[^:=]+)?\s*:(?!=)\s*(.*)$/.exec(ln);
    if (m && !ln.startsWith(" ") && !ln.startsWith("	")) {
      const name2 = m[1];
      if (["set", "alias", "export"].includes(name2)) {
        lastComment = "";
        continue;
      }
      const deps = m[2].trim() ? m[2].trim().split(/\s+/).filter(Boolean) : [];
      tasks.push({
        source: "justfile",
        name: name2,
        run: `just ${name2}`,
        detail: lastComment || (deps.length ? `deps: ${deps.join(", ")}` : "just recipe"),
        deps
      });
      lastComment = "";
    }
  }
  return tasks;
}
function parsePyprojectTasks(tomlText) {
  const tasks = [];
  let section = "";
  for (const raw of String(tomlText ?? "").split(/\r?\n/)) {
    const ln = raw.trim();
    if (!ln || ln.startsWith("#")) continue;
    const sec = /^\[([^\]]+)\]$/.exec(ln);
    if (sec) {
      section = sec[1].trim();
      continue;
    }
    if (section === "project.scripts" || section === "tool.poe.tasks") {
      const kv = /^([A-Za-z0-9_.-]+)\s*=\s*(.+)$/.exec(ln);
      if (!kv) continue;
      const name2 = kv[1];
      const val = kv[2].replace(/^["']|["']$/g, "");
      tasks.push({
        source: "pyproject.toml",
        name: name2,
        run: section === "tool.poe.tasks" ? `poe ${name2}` : name2,
        detail: val,
        deps: []
      });
    }
  }
  return tasks;
}

// src/index.mjs
var name = "makefile-task-runner";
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
async function readIfExists(filePath) {
  try {
    return await readFile(filePath, "utf8");
  } catch {
    return null;
  }
}
async function discoverWorkspaceTasks(dir) {
  const cwd = resolve(dir || process.cwd());
  const [pkg, mk, mkLower, just, py] = await Promise.all([
    readIfExists(join(cwd, "package.json")),
    readIfExists(join(cwd, "Makefile")),
    readIfExists(join(cwd, "makefile")),
    readIfExists(join(cwd, "justfile")),
    readIfExists(join(cwd, "pyproject.toml"))
  ]);
  const tasks = [];
  if (pkg) tasks.push(...parsePackageJsonScripts(pkg));
  if (mk || mkLower) tasks.push(...parseMakefileTargets(mk || mkLower));
  if (just) tasks.push(...parseJustfileRecipes(just));
  if (py) tasks.push(...parsePyprojectTasks(py));
  const sources = [...new Set(tasks.map((t) => t.source))];
  return { cwd, count: tasks.length, sources, tasks };
}
async function apply(ctx) {
  const defaultCwd = () => process.env.DSH_TASKS_CWD || process.cwd();
  ctx.effect(() => ctx.webServer.register({
    kind: "prefix",
    path: "/tasks-api",
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, "http://127.0.0.1");
        const sub = url.pathname.slice("/tasks-api".length) || "/";
        if (req.method === "GET" && sub === "/discover") {
          const cwd = url.searchParams.get("cwd") || defaultCwd();
          sendJson(res, 200, { ok: true, ...await discoverWorkspaceTasks(cwd) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "makefile-task-runner: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "tasks",
      description: "Discover scripts & targets from package.json, Makefile, justfile & pyproject.toml (read-only, zero tokens)",
      input: "[workspace-dir]",
      handler: async (inv) => {
        const dir = String(inv?.rawInput ?? "").trim() || defaultCwd();
        const r = await discoverWorkspaceTasks(dir);
        if (!r.count) return { kind: "success", text: `No package.json / Makefile / justfile / pyproject.toml tasks found in ${r.cwd}` };
        const lines = [
          `Discovered ${r.count} task(s) from [${r.sources.join(", ")}] in ${r.cwd}:`,
          ...r.tasks.slice(0, 30).map((t) => `  [${t.source}] ${t.run} \u2014 ${t.detail.slice(0, 80)}`)
        ];
        return { kind: "success", text: lines.join("\n") };
      }
    }), "makefile-task-runner: /tasks");
  });
}
export {
  apply,
  discoverWorkspaceTasks,
  inject,
  name
};
//# sourceMappingURL=index.js.map

// Pure read-only parsers for package.json, Makefile, justfile & pyproject.toml tasks

export function parsePackageJsonScripts(jsonText) {
  try {
    const obj = JSON.parse(String(jsonText ?? '{}'));
    const scripts = obj?.scripts;
    if (!scripts || typeof scripts !== 'object') return [];
    return Object.entries(scripts).map(([name, cmd]) => ({
      source: 'package.json',
      name,
      run: `npm run ${name}`,
      detail: String(cmd),
      deps: [],
    }));
  } catch {
    return [];
  }
}

export function parseMakefileTargets(makefileText) {
  const tasks = [];
  const lines = String(makefileText ?? '').split(/\r?\n/);
  const seen = new Set();

  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    if (!ln || ln.startsWith('\t') || ln.startsWith(' ') || ln.startsWith('#')) continue;
    const m = /^([A-Za-z0-9_./-]+)\s*:(?![=])\s*([^#\n]*)(?:##\s*(.*))?$/.exec(ln);
    if (!m) continue;
    const target = m[1];
    if (target.startsWith('.') || seen.has(target)) continue;
    seen.add(target);
    const deps = m[2].trim() ? m[2].trim().split(/\s+/).filter(Boolean) : [];
    const doc = (m[3] || '').trim();
    tasks.push({
      source: 'Makefile',
      name: target,
      run: `make ${target}`,
      detail: doc || (deps.length ? `deps: ${deps.join(', ')}` : 'Makefile target'),
      deps,
    });
  }
  return tasks;
}

export function parseJustfileRecipes(justText) {
  const tasks = [];
  const lines = String(justText ?? '').split(/\r?\n/);
  let lastComment = '';

  for (const ln of lines) {
    if (/^\s*#/.test(ln)) {
      lastComment = ln.replace(/^\s*#\s?/, '').trim();
      continue;
    }
    if (!ln.trim()) {
      lastComment = '';
      continue;
    }
    const m = /^([a-zA-Z_][a-zA-Z0-9_-]*)(?:\s+[^:=]+)?\s*:(?!=)\s*(.*)$/.exec(ln);
    if (m && !ln.startsWith(' ') && !ln.startsWith('\t')) {
      const name = m[1];
      if (['set', 'alias', 'export'].includes(name)) {
        lastComment = '';
        continue;
      }
      const deps = m[2].trim() ? m[2].trim().split(/\s+/).filter(Boolean) : [];
      tasks.push({
        source: 'justfile',
        name,
        run: `just ${name}`,
        detail: lastComment || (deps.length ? `deps: ${deps.join(', ')}` : 'just recipe'),
        deps,
      });
      lastComment = '';
    }
  }
  return tasks;
}

export function parsePyprojectTasks(tomlText) {
  const tasks = [];
  let section = '';
  for (const raw of String(tomlText ?? '').split(/\r?\n/)) {
    const ln = raw.trim();
    if (!ln || ln.startsWith('#')) continue;
    const sec = /^\[([^\]]+)\]$/.exec(ln);
    if (sec) {
      section = sec[1].trim();
      continue;
    }
    if (section === 'project.scripts' || section === 'tool.poe.tasks') {
      const kv = /^([A-Za-z0-9_.-]+)\s*=\s*(.+)$/.exec(ln);
      if (!kv) continue;
      const name = kv[1];
      const val = kv[2].replace(/^["']|["']$/g, '');
      tasks.push({
        source: 'pyproject.toml',
        name,
        run: section === 'tool.poe.tasks' ? `poe ${name}` : name,
        detail: val,
        deps: [],
      });
    }
  }
  return tasks;
}

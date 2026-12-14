// Offline .gitignore template composer & gitignore pattern matcher (browser + Node)

export const GITIGNORE_PRESETS = {
  node: ['node_modules/', 'npm-debug.log*', 'yarn-error.log*', 'pnpm-debug.log*', '.env', '.env.local', 'dist/', 'build/', 'coverage/', '.cache/'],
  python: ['__pycache__/', '*.py[cod]', '.venv/', 'venv/', '.pytest_cache/', '.mypy_cache/', '.ruff_cache/', '*.egg-info/', 'dist/', 'build/', '.env'],
  rust: ['target/', '**/*.rs.bk', '*.pdb'],
  go: ['bin/', '*.exe', '*.test', '*.out', 'vendor/'],
  docker: ['.dockerignore', '*.log', 'docker-compose.override.yml'],
  'ai-ml': ['*.ckpt', '*.safetensors', '*.gguf', '*.onnx', '*.pt', '*.pth', 'wandb/', '.huggingface/', 'checkpoints/'],
  macos: ['.DS_Store', '.AppleDouble', '.LSOverride', '._*'],
  windows: ['Thumbs.db', 'ehthumbs.db', 'Desktop.ini', '$RECYCLE.BIN/'],
  ide: ['.vscode/*', '!.vscode/extensions.json', '.idea/', '*.swp', '*.swo', '*~'],
};

export function composeGitignore(presetNames = ['node', 'macos', 'windows']) {
  const seen = new Set();
  const sections = [];
  for (const raw of presetNames) {
    const key = String(raw).trim().toLowerCase();
    const rules = GITIGNORE_PRESETS[key];
    if (!rules) continue;
    const fresh = [];
    for (const r of rules) {
      if (!seen.has(r)) {
        seen.add(r);
        fresh.push(r);
      }
    }
    if (fresh.length) {
      sections.push(`# === ${key} ===\n${fresh.join('\n')}`);
    }
  }
  return sections.join('\n\n') + (sections.length ? '\n' : '');
}

function globToRegex(glob) {
  let out = '';
  for (let i = 0; i < glob.length; i++) {
    const ch = glob[i];
    if (ch === '*') {
      if (glob[i + 1] === '*') {
        if (glob[i + 2] === '/') {
          out += '(?:.*/)?';
          i += 2;
        } else {
          out += '.*';
          i += 1;
        }
      } else {
        out += '[^/]*';
      }
    } else if (ch === '?') {
      out += '[^/]';
    } else if ('\\^$.|+()[]{}'.includes(ch)) {
      out += `\\${ch}`;
    } else {
      out += ch;
    }
  }
  return out;
}

function compileRule(rawLine, lineNumber) {
  const trimmed = rawLine.trim();
  if (!trimmed || trimmed.startsWith('#')) return null;

  let rule = trimmed;
  let negated = false;
  if (rule.startsWith('!')) {
    negated = true;
    rule = rule.slice(1);
  }
  if (!rule) return null;

  const dirOnly = rule.endsWith('/');
  if (dirOnly) rule = rule.slice(0, -1);

  const anchored = rule.startsWith('/');
  if (anchored) rule = rule.slice(1);

  const hasSlash = rule.includes('/');
  const body = globToRegex(rule);

  let rx;
  if (anchored || hasSlash) {
    rx = new RegExp(`^${body}(?:/.*)?$`);
  } else {
    rx = new RegExp(`(?:^|/)${body}(?:/.*)?$`);
  }

  return { raw: trimmed, lineNumber, negated, dirOnly, rx };
}

export function testGitignorePath(rulesText, targetPath, { isDir = false } = {}) {
  const normalized = String(targetPath ?? '').replace(/\\/g, '/').replace(/^\/+/, '');
  const pathIsDir = isDir || normalized.endsWith('/');
  const cleanPath = normalized.replace(/\/+$/, '');
  const lines = String(rulesText ?? '').split(/\r?\n/);

  let ignored = false;
  let matchedRule = null;
  let matchedLine = null;
  const trace = [];

  for (let i = 0; i < lines.length; i++) {
    const compiled = compileRule(lines[i], i + 1);
    if (!compiled) continue;

    let hit = false;
    if (compiled.dirOnly) {
      // Directory-only rule matches either the directory itself or any path nested beneath it
      const segments = cleanPath.split('/');
      const maxCheck = pathIsDir ? segments.length : segments.length - 1;
      for (let d = 1; d <= maxCheck; d++) {
        if (compiled.rx.test(segments.slice(0, d).join('/'))) {
          hit = true;
          break;
        }
      }
    } else {
      hit = compiled.rx.test(cleanPath);
    }

    if (hit) {
      ignored = !compiled.negated;
      matchedRule = compiled.raw;
      matchedLine = compiled.lineNumber;
      trace.push({ line: compiled.lineNumber, rule: compiled.raw, action: compiled.negated ? 'UNIGNORE' : 'IGNORE' });
    }
  }

  return { path: cleanPath, isDir: pathIsDir, ignored, matchedRule, matchedLine, trace };
}

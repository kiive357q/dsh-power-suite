window.__ModuleLoader__.load({id:"dsh-gitignore-studio",factory:(require)=>{var module={exports:{}};var exports=module.exports;
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client.jsx
var client_exports = {};
__export(client_exports, {
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(client_exports);
var import_react = __toESM(require("react"), 1);
var import_react_dom = require("react-dom");

// src/gi-core.mjs
var GITIGNORE_PRESETS = {
  node: ["node_modules/", "npm-debug.log*", "yarn-error.log*", "pnpm-debug.log*", ".env", ".env.local", "dist/", "build/", "coverage/", ".cache/"],
  python: ["__pycache__/", "*.py[cod]", ".venv/", "venv/", ".pytest_cache/", ".mypy_cache/", ".ruff_cache/", "*.egg-info/", "dist/", "build/", ".env"],
  rust: ["target/", "**/*.rs.bk", "*.pdb"],
  go: ["bin/", "*.exe", "*.test", "*.out", "vendor/"],
  docker: [".dockerignore", "*.log", "docker-compose.override.yml"],
  "ai-ml": ["*.ckpt", "*.safetensors", "*.gguf", "*.onnx", "*.pt", "*.pth", "wandb/", ".huggingface/", "checkpoints/"],
  macos: [".DS_Store", ".AppleDouble", ".LSOverride", "._*"],
  windows: ["Thumbs.db", "ehthumbs.db", "Desktop.ini", "$RECYCLE.BIN/"],
  ide: [".vscode/*", "!.vscode/extensions.json", ".idea/", "*.swp", "*.swo", "*~"]
};
function composeGitignore(presetNames = ["node", "macos", "windows"]) {
  const seen = /* @__PURE__ */ new Set();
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
      sections.push(`# === ${key} ===
${fresh.join("\n")}`);
    }
  }
  return sections.join("\n\n") + (sections.length ? "\n" : "");
}
function globToRegex(glob) {
  let out = "";
  for (let i = 0; i < glob.length; i++) {
    const ch = glob[i];
    if (ch === "*") {
      if (glob[i + 1] === "*") {
        if (glob[i + 2] === "/") {
          out += "(?:.*/)?";
          i += 2;
        } else {
          out += ".*";
          i += 1;
        }
      } else {
        out += "[^/]*";
      }
    } else if (ch === "?") {
      out += "[^/]";
    } else if ("\\^$.|+()[]{}".includes(ch)) {
      out += `\\${ch}`;
    } else {
      out += ch;
    }
  }
  return out;
}
function compileRule(rawLine, lineNumber) {
  const trimmed = rawLine.trim();
  if (!trimmed || trimmed.startsWith("#")) return null;
  let rule = trimmed;
  let negated = false;
  if (rule.startsWith("!")) {
    negated = true;
    rule = rule.slice(1);
  }
  if (!rule) return null;
  const dirOnly = rule.endsWith("/");
  if (dirOnly) rule = rule.slice(0, -1);
  const anchored = rule.startsWith("/");
  if (anchored) rule = rule.slice(1);
  const hasSlash = rule.includes("/");
  const body = globToRegex(rule);
  let rx;
  if (anchored || hasSlash) {
    rx = new RegExp(`^${body}(?:/.*)?$`);
  } else {
    rx = new RegExp(`(?:^|/)${body}(?:/.*)?$`);
  }
  return { raw: trimmed, lineNumber, negated, dirOnly, rx };
}
function testGitignorePath(rulesText, targetPath, { isDir = false } = {}) {
  const normalized = String(targetPath ?? "").replace(/\\/g, "/").replace(/^\/+/, "");
  const pathIsDir = isDir || normalized.endsWith("/");
  const cleanPath = normalized.replace(/\/+$/, "");
  const lines = String(rulesText ?? "").split(/\r?\n/);
  let ignored = false;
  let matchedRule = null;
  let matchedLine = null;
  const trace = [];
  for (let i = 0; i < lines.length; i++) {
    const compiled = compileRule(lines[i], i + 1);
    if (!compiled) continue;
    let hit = false;
    if (compiled.dirOnly) {
      const segments = cleanPath.split("/");
      const maxCheck = pathIsDir ? segments.length : segments.length - 1;
      for (let d = 1; d <= maxCheck; d++) {
        if (compiled.rx.test(segments.slice(0, d).join("/"))) {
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
      trace.push({ line: compiled.lineNumber, rule: compiled.raw, action: compiled.negated ? "UNIGNORE" : "IGNORE" });
    }
  }
  return { path: cleanPath, isDir: pathIsDir, ignored, matchedRule, matchedLine, trace };
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-gitignore-studio";
var TAB_KIND = "gitignore-studio";
var inject = ["slots"];
function makeStore() {
  let open = false;
  const ls = /* @__PURE__ */ new Set();
  return {
    getSnapshot: () => open,
    subscribe: (fn) => {
      ls.add(fn);
      return () => ls.delete(fn);
    },
    toggle: () => {
      open = !open;
      ls.forEach((fn) => fn());
    },
    close: () => {
      open = false;
      ls.forEach((fn) => fn());
    }
  };
}
function ShieldOffIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M9 12l2 2 4-4" })
  ] });
}
function GitignorePanel({ onClose }) {
  const [selected, setSelected] = (0, import_react.useState)(["node", "python", "ide", "macos", "windows"]);
  const [customRules, setCustomRules] = (0, import_react.useState)("");
  const [testPath, setTestPath] = (0, import_react.useState)(".vscode/extensions.json");
  const [notice, setNotice] = (0, import_react.useState)("");
  const rules = (0, import_react.useMemo)(() => {
    const base = composeGitignore(selected);
    return customRules.trim() ? `${base}
# === custom ===
${customRules.trim()}
` : base;
  }, [selected, customRules]);
  const match = (0, import_react.useMemo)(() => testGitignorePath(rules, testPath), [rules, testPath]);
  const togglePreset = (key) => {
    setSelected((prev) => prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]);
  };
  const copyRules = async () => {
    try {
      await navigator.clipboard.writeText(rules);
      setNotice(`Copied .gitignore (${selected.length} preset(s)).`);
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "gi-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "gi-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: ".gitignore Studio" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "gi-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "gi-primary", onClick: copyRules, children: "Copy .gitignore" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "gi-chips", children: Object.keys(GITIGNORE_PRESETS).map((k) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: selected.includes(k) ? "gi-primary" : "", onClick: () => togglePreset(k), children: k }, k)) }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "gi-test", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
        "input",
        {
          type: "text",
          value: testPath,
          onChange: (e) => setTestPath(e.target.value),
          placeholder: "Test relative path (e.g. dist/bundle.js or .vscode/extensions.json)",
          spellCheck: false
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: match.ignored ? "gi-ignored" : "gi-tracked", children: [
        match.ignored ? "IGNORED" : "TRACKED",
        match.matchedRule ? ` \xB7 L${match.matchedLine}: ${match.matchedRule}` : " \xB7 no rule matched"
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
      "textarea",
      {
        rows: 2,
        value: customRules,
        onChange: (e) => setCustomRules(e.target.value),
        placeholder: "Optional custom rules (e.g. *.local or !important.log)",
        spellCheck: false
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "gi-pre", children: rules }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "gi-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "gi-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "gi-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(GitignorePanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "gi-tbtn", title: ".gitignore Composer & Pattern Matcher", "aria-label": "gitignore Studio", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldOffIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".gi-tbtn {\n  display: inline-flex; align-items: center; justify-content: center;\n  width: 28px; height: 28px; border: 0; border-radius: 6px;\n  background: transparent; color: inherit; cursor: pointer;\n}\n.gi-tbtn:hover { background: rgba(128,128,128,.16); }\n.gi-mask {\n  position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;\n  background: rgba(10,12,18,.56); backdrop-filter: blur(2px);\n}\n.gi-modal {\n  width: min(720px, 94vw); max-height: 86vh; overflow: auto; border-radius: 12px;\n  background: var(--bg-primary, #14171f); color: var(--text-primary, #e7eaf0);\n  border: 1px solid rgba(148,163,184,.25); padding: 14px;\n}\n.gi-panel { display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; }\n.gi-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }\n.gi-row, .gi-chips { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }\n.gi-panel button {\n  border: 1px solid rgba(148,163,184,.3); border-radius: 6px; padding: 3px 9px;\n  background: rgba(148,163,184,.12); color: inherit; cursor: pointer; font-size: 12px;\n}\n.gi-panel button.gi-primary { background: #2563eb; border-color: #2563eb; color: #fff; }\n.gi-test { display: flex; flex-direction: column; gap: 5px; }\n.gi-test input, .gi-panel textarea {\n  width: 100%; box-sizing: border-box; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n  font-size: 12px; padding: 6px 8px; border-radius: 6px; border: 1px solid rgba(148,163,184,.28);\n  background: rgba(15,23,42,.38); color: inherit;\n}\n.gi-ignored { color: #f59e0b; font-weight: 600; font-size: 12px; }\n.gi-tracked { color: #22c55e; font-weight: 600; font-size: 12px; }\n.gi-pre {\n  margin: 0; padding: 9px; border-radius: 8px; max-height: 260px; overflow: auto;\n  background: rgba(15,23,42,.5); border: 1px solid rgba(148,163,184,.2);\n  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.5px;\n}\n.gi-notice { font-size: 11.5px; color: #38bdf8; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "gitignore-studio: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => ".gitignore",
      guide: [{ id: "gitignore-studio", order: 52, title: () => ".gitignore Studio", description: () => "Multi-stack .gitignore composer & negation/globstar rule tester", icon: ShieldOffIcon }]
    });
  }, "gitignore-studio: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(GitignorePanel, {})
  )), "gitignore-studio: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "gitignore-studio-modal", order: 74, inject: () => ({ store }) },
    ModalHost
  )), "gitignore-studio: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "gitignore-studio-trigger", order: 49, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "gitignore-studio: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

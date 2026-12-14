window.__ModuleLoader__.load({id:"dsh-toml-config-lab",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/toml-core.mjs
function stripComment(line) {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle && line[i - 1] !== "\\") inDouble = !inDouble;
    else if (ch === "#" && !inSingle && !inDouble) return line.slice(0, i);
  }
  return line;
}
function splitTopLevel(str, sep = ",") {
  const parts = [];
  let cur = "";
  let depthSq = 0;
  let depthCurly = 0;
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle && str[i - 1] !== "\\") inDouble = !inDouble;
    else if (!inSingle && !inDouble) {
      if (ch === "[") depthSq += 1;
      else if (ch === "]") depthSq -= 1;
      else if (ch === "{") depthCurly += 1;
      else if (ch === "}") depthCurly -= 1;
      else if (ch === sep && depthSq === 0 && depthCurly === 0) {
        parts.push(cur);
        cur = "";
        continue;
      }
    }
    cur += ch;
  }
  if (cur.trim() !== "") parts.push(cur);
  return parts;
}
function parseValue(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (s === "true") return true;
  if (s === "false") return false;
  if (/^[+-]?\d[\d_]*$/.test(s)) return Number(s.replaceAll("_", ""));
  if (/^[+-]?\d[\d_]*\.\d[\d_]*$/.test(s)) return Number(s.replaceAll("_", ""));
  if (s.startsWith('"') && s.endsWith('"') || s.startsWith("'") && s.endsWith("'")) {
    if (s.startsWith('"')) {
      try {
        return JSON.parse(s);
      } catch {
        return s.slice(1, -1);
      }
    }
    return s.slice(1, -1);
  }
  if (s.startsWith("[") && s.endsWith("]")) {
    const inner = s.slice(1, -1).trim();
    if (!inner) return [];
    return splitTopLevel(inner, ",").map(parseValue);
  }
  if (s.startsWith("{") && s.endsWith("}")) {
    const inner = s.slice(1, -1).trim();
    const obj = {};
    if (!inner) return obj;
    for (const entry of splitTopLevel(inner, ",")) {
      const eq = entry.indexOf("=");
      if (eq > 0) {
        const k = entry.slice(0, eq).trim().replace(/^["']|["']$/g, "");
        obj[k] = parseValue(entry.slice(eq + 1));
      }
    }
    return obj;
  }
  return s;
}
function ensurePath(root, dottedKeys, isArrayTable = false) {
  let cur = root;
  for (let i = 0; i < dottedKeys.length; i += 1) {
    const k = dottedKeys[i];
    const isLast = i === dottedKeys.length - 1;
    if (isLast && isArrayTable) {
      if (!Array.isArray(cur[k])) cur[k] = [];
      const item = {};
      cur[k].push(item);
      return item;
    }
    if (Array.isArray(cur[k])) {
      cur = cur[k][cur[k].length - 1];
    } else {
      if (!cur[k] || typeof cur[k] !== "object") cur[k] = {};
      cur = cur[k];
    }
  }
  return cur;
}
function parseToml(text) {
  const root = {};
  let section = root;
  const lines = String(text || "").split(/\r?\n/);
  let i = 0;
  while (i < lines.length) {
    let line = stripComment(lines[i]).trim();
    i += 1;
    if (!line) continue;
    while (line.includes("[") && !line.startsWith("[") && (line.match(/\[/g)?.length || 0) > (line.match(/\]/g)?.length || 0) && i < lines.length) {
      line += " " + stripComment(lines[i]).trim();
      i += 1;
    }
    const arrTbl = /^\[\[([^\]]+)\]\]$/.exec(line);
    if (arrTbl) {
      const keys = arrTbl[1].split(".").map((k) => k.trim().replace(/^["']|["']$/g, ""));
      section = ensurePath(root, keys, true);
      continue;
    }
    const tbl = /^\[([^\]]+)\]$/.exec(line);
    if (tbl) {
      const keys = tbl[1].split(".").map((k) => k.trim().replace(/^["']|["']$/g, ""));
      section = ensurePath(root, keys, false);
      continue;
    }
    const eq = line.indexOf("=");
    if (eq > 0) {
      const rawKey = line.slice(0, eq).trim();
      const rawVal = line.slice(eq + 1).trim();
      const parts = rawKey.split(".").map((k) => k.trim().replace(/^["']|["']$/g, ""));
      const target = parts.length > 1 ? ensurePath(section, parts.slice(0, -1), false) : section;
      target[parts[parts.length - 1]] = parseValue(rawVal);
    }
  }
  return root;
}
function tomlVal(v) {
  if (v === null || v === void 0) return '""';
  if (typeof v === "boolean" || typeof v === "number") return String(v);
  if (typeof v === "string") return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(tomlVal).join(", ")}]`;
  if (typeof v === "object") {
    const inner = Object.entries(v).map(([k, val]) => `${k} = ${tomlVal(val)}`).join(", ");
    return `{ ${inner} }`;
  }
  return JSON.stringify(String(v));
}
function jsonToToml(obj, prefix = []) {
  const scalars = [];
  const tables = [];
  for (const [k, v] of Object.entries(obj || {})) {
    const safeKey = /^[A-Za-z0-9_-]+$/.test(k) ? k : JSON.stringify(k);
    if (v && typeof v === "object" && !Array.isArray(v)) {
      tables.push([safeKey, v]);
    } else if (Array.isArray(v) && v.length > 0 && v.every((x) => x && typeof x === "object" && !Array.isArray(x))) {
      for (const item of v) {
        const path = [...prefix, safeKey].join(".");
        tables.push([`__ARR__${path}`, item]);
      }
    } else {
      scalars.push(`${safeKey} = ${tomlVal(v)}`);
    }
  }
  const blocks = [];
  if (scalars.length) blocks.push(scalars.join("\n"));
  for (const [key, val] of tables) {
    if (key.startsWith("__ARR__")) {
      const header = `[[${key.slice(7)}]]`;
      blocks.push(`${header}
${jsonToToml(val, [])}`);
    } else {
      const nextPrefix = [...prefix, key];
      blocks.push(`[${nextPrefix.join(".")}]
${jsonToToml(val, nextPrefix)}`);
    }
  }
  return blocks.filter(Boolean).join("\n\n");
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-toml-config-lab";
var TAB_KIND = "toml-config-lab";
var inject = ["slots"];
var SAMPLE_TOML = `[project]
name = "win-ai-gateway"
version = "0.2.0"
requires-python = ">=3.10"
dependencies = [
  "fastapi>=0.115.0",
  "uvicorn>=0.30.0"
]

[tool.pytest.ini_options]
testpaths = ["tests"]`;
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
function ConfigIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "4", y1: "21", x2: "4", y2: "14" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "4", y1: "10", x2: "4", y2: "3" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "12", y1: "21", x2: "12", y2: "12" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "12", y1: "8", x2: "12", y2: "3" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "20", y1: "21", x2: "20", y2: "16" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "20", y1: "12", x2: "20", y2: "3" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "1", y1: "14", x2: "7", y2: "14" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "9", y1: "8", x2: "15", y2: "8" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "17", y1: "16", x2: "23", y2: "16" })
  ] });
}
function TomlPanel({ onClose }) {
  const [dir, setDir] = (0, import_react.useState)("toml2json");
  const [input, setInput] = (0, import_react.useState)(SAMPLE_TOML);
  const [notice, setNotice] = (0, import_react.useState)("");
  const result = (0, import_react.useMemo)(() => {
    try {
      if (dir === "toml2json") {
        return { ok: true, out: JSON.stringify(parseToml(input), null, 2) };
      }
      return { ok: true, out: jsonToToml(JSON.parse(input)) };
    } catch (e) {
      return { ok: false, out: `Error: ${e.message}` };
    }
  }, [dir, input]);
  const copyOut = async () => {
    if (!result.ok) return;
    try {
      await navigator.clipboard.writeText(result.out);
      setNotice("Copied converted output.");
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "tcl-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "tcl-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "TOML / INI Config Lab" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "tcl-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "tcl-primary", onClick: copyOut, children: "Copy" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "tcl-tabs", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", "aria-pressed": dir === "toml2json", onClick: () => setDir("toml2json"), children: "TOML / INI \u2192 JSON" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", "aria-pressed": dir === "json2toml", onClick: () => setDir("json2toml"), children: "JSON \u2192 TOML" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 7, value: input, onChange: (e) => setInput(e.target.value), spellCheck: false }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: `tcl-out ${result.ok ? "" : "bad"}`, children: result.out }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "tcl-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "tcl-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "tcl-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TomlPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "tcl-tbtn", title: "TOML / INI Config Lab", "aria-label": "TOML Config Lab", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ConfigIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = '.tcl-panel { padding:12px; color:#e6edf8; font:12px/1.5 system-ui,-apple-system,sans-serif; }\n.tcl-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }\n.tcl-row { display:flex; align-items:center; gap:6px; }\n.tcl-tabs { display:flex; gap:6px; margin-bottom:8px; }\n.tcl-panel button { padding:4px 8px; border-radius:6px; border:1px solid #ffffff24; background:#192338; color:#e6edf8; cursor:pointer; font-size:11px; }\n.tcl-tabs button[aria-pressed="true"], .tcl-primary { background:#2563eb33!important; border-color:#60a5fa88!important; color:#bfdbfe!important; }\n.tcl-panel textarea { width:100%; background:#0e1524; color:#e6edf8; border:1px solid #ffffff28; border-radius:6px; padding:6px 8px; font:11px/1.45 ui-monospace,Consolas,monospace; box-sizing:border-box; margin-bottom:8px; resize:vertical; }\n.tcl-out { background:#0a0f1a; border:1px solid #ffffff1c; border-radius:8px; padding:9px; margin:0; max-height:240px; overflow:auto; white-space:pre-wrap; font:11px/1.45 ui-monospace,Consolas,monospace; }\n.tcl-out.bad { border-color:#f8717166; color:#fecaca; background:#231217; }\n.tcl-notice { margin-top:8px; padding:6px 8px; border-radius:6px; background:#1c2940; color:#93c5fd; font-size:11px; }\n.tcl-mask { position:fixed; inset:0; z-index:9998; background:#00000070; display:grid; place-items:center; padding:16px; }\n.tcl-modal { width:min(640px,100%); background:#0f1624; border:1px solid #2b3a59; border-radius:12px; box-shadow:0 16px 48px #000a; }\n.tcl-tbtn { width:28px; height:28px; display:inline-grid; place-items:center; border:0; border-radius:6px; background:transparent; color:inherit; cursor:pointer; }\n.tcl-tbtn:hover { background:#ffffff14; }\n';
    document.head.appendChild(style);
    return () => style.remove();
  }, "toml-config-lab: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "TOML Lab",
      guide: [{ id: "toml-config-lab", order: 39, title: () => "TOML / INI Config Lab", description: () => "Bidirectional TOML/INI <-> JSON converter for pyproject.toml & Cargo.toml", icon: ConfigIcon }]
    });
  }, "toml-config-lab: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TomlPanel, {})
  )), "toml-config-lab: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "toml-config-lab-modal", order: 61, inject: () => ({ store }) },
    ModalHost
  )), "toml-config-lab: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "toml-config-lab-trigger", order: 62, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "toml-config-lab: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

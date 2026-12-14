window.__ModuleLoader__.load({id:"dsh-json-schema-lab",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/json-core.mjs
function sortObjectKeys(val) {
  if (Array.isArray(val)) return val.map(sortObjectKeys);
  if (val && typeof val === "object") {
    const out = {};
    for (const k of Object.keys(val).sort()) {
      out[k] = sortObjectKeys(val[k]);
    }
    return out;
  }
  return val;
}
function formatJson(raw, { indent = 2, sortKeys = false } = {}) {
  const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
  const target = sortKeys ? sortObjectKeys(parsed) : parsed;
  return JSON.stringify(target, null, indent);
}
function minifyJson(raw) {
  const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
  return JSON.stringify(parsed);
}
function collectDescendants(node, key, out) {
  if (Array.isArray(node)) {
    for (const item of node) collectDescendants(item, key, out);
  } else if (node && typeof node === "object") {
    if (Object.hasOwn(node, key)) out.push(node[key]);
    for (const v of Object.values(node)) collectDescendants(v, key, out);
  }
}
function queryJsonPath(data, expr) {
  const path = String(expr || "$").trim();
  if (!path || path === "$") return [data];
  if (!path.startsWith("$")) {
    throw new Error('JSONPath must start with "$" (e.g. $.items[*].name or $..id)');
  }
  const tokens = [];
  let i = 1;
  while (i < path.length) {
    if (path.startsWith("..", i)) {
      i += 2;
      const m = /^([A-Za-z0-9_$-]+)/.exec(path.slice(i));
      if (!m) throw new Error(`Invalid recursive segment near "${path.slice(i)}"`);
      tokens.push({ kind: "desc", key: m[1] });
      i += m[1].length;
    } else if (path[i] === ".") {
      i += 1;
      if (path[i] === "*") {
        tokens.push({ kind: "wild" });
        i += 1;
      } else {
        const m = /^([A-Za-z0-9_$-]+)/.exec(path.slice(i));
        if (!m) throw new Error(`Invalid property segment near "${path.slice(i)}"`);
        tokens.push({ kind: "prop", key: m[1] });
        i += m[1].length;
      }
    } else if (path[i] === "[") {
      const close = path.indexOf("]", i);
      if (close < 0) throw new Error('Unclosed bracket "[" in JSONPath');
      const inner = path.slice(i + 1, close).trim();
      if (inner === "*") {
        tokens.push({ kind: "wild" });
      } else if (/^-?\d+$/.test(inner)) {
        tokens.push({ kind: "index", index: Number(inner) });
      } else if (inner.startsWith('"') && inner.endsWith('"') || inner.startsWith("'") && inner.endsWith("'")) {
        tokens.push({ kind: "prop", key: inner.slice(1, -1) });
      } else {
        throw new Error(`Unsupported bracket expression "[${inner}]"`);
      }
      i = close + 1;
    } else {
      throw new Error(`Unexpected token "${path[i]}" at position ${i}`);
    }
  }
  let current = [data];
  for (const tok of tokens) {
    const next = [];
    for (const node of current) {
      if (node === null || node === void 0) continue;
      if (tok.kind === "prop") {
        if (typeof node === "object" && !Array.isArray(node) && Object.hasOwn(node, tok.key)) {
          next.push(node[tok.key]);
        }
      } else if (tok.kind === "index") {
        if (Array.isArray(node)) {
          const idx = tok.index < 0 ? node.length + tok.index : tok.index;
          if (idx >= 0 && idx < node.length) next.push(node[idx]);
        }
      } else if (tok.kind === "wild") {
        if (Array.isArray(node)) next.push(...node);
        else if (typeof node === "object") next.push(...Object.values(node));
      } else if (tok.kind === "desc") {
        collectDescendants(node, tok.key, next);
      }
    }
    current = next;
  }
  return current;
}
function toPascal(name) {
  const clean = String(name || "Root").replace(/[^A-Za-z0-9]+/g, " ").trim().split(/\s+/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join("");
  return /^[A-Za-z_]/.test(clean) ? clean : `Type${clean || "Root"}`;
}
function safePropKey(key) {
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key) ? key : JSON.stringify(key);
}
function jsonToTypeScript(data, rootName = "Root") {
  const interfaces = [];
  const usedNames = /* @__PURE__ */ new Set();
  const allocName = (base) => {
    let cand = toPascal(base);
    let n = 2;
    while (usedNames.has(cand)) {
      cand = `${toPascal(base)}${n++}`;
    }
    usedNames.add(cand);
    return cand;
  };
  const infer = (val, hint) => {
    if (val === null) return "null";
    if (typeof val === "string") return "string";
    if (typeof val === "number") return "number";
    if (typeof val === "boolean") return "boolean";
    if (Array.isArray(val)) {
      if (!val.length) return "unknown[]";
      const allObjs = val.every((x) => x && typeof x === "object" && !Array.isArray(x));
      if (allObjs) {
        const merged = mergeObjectsForTs(val, `${hint}Item`);
        return `${merged}[]`;
      }
      const types = [...new Set(val.map((x) => infer(x, `${hint}Item`)))];
      return types.length === 1 ? `${types[0]}[]` : `(${types.join(" | ")})[]`;
    }
    if (typeof val === "object") {
      return mergeObjectsForTs([val], hint);
    }
    return "unknown";
  };
  const mergeObjectsForTs = (objs, hint) => {
    const ifaceName = allocName(hint);
    const keyCounts = /* @__PURE__ */ new Map();
    const keySamples = /* @__PURE__ */ new Map();
    for (const obj of objs) {
      for (const [k, v] of Object.entries(obj)) {
        keyCounts.set(k, (keyCounts.get(k) || 0) + 1);
        if (!keySamples.has(k)) keySamples.set(k, []);
        keySamples.get(k).push(v);
      }
    }
    const lines = [`export interface ${ifaceName} {`];
    for (const [k, vals] of keySamples.entries()) {
      const opt = keyCounts.get(k) < objs.length ? "?" : "";
      const nonNull = vals.filter((x) => x !== null && x !== void 0);
      const hasNull = vals.some((x) => x === null);
      let t = "unknown";
      if (nonNull.length) {
        const allSubObjs = nonNull.every((x) => x && typeof x === "object" && !Array.isArray(x));
        if (allSubObjs) {
          t = mergeObjectsForTs(nonNull, k);
        } else {
          t = [...new Set(nonNull.map((x) => infer(x, k)))].join(" | ");
        }
      }
      if (hasNull && !t.includes("null")) t = nonNull.length ? `${t} | null` : "null";
      lines.push(`  ${safePropKey(k)}${opt}: ${t};`);
    }
    lines.push("}");
    interfaces.push(lines.join("\n"));
    return ifaceName;
  };
  const rootType = infer(data, rootName);
  if (!interfaces.length) {
    return `export type ${toPascal(rootName)} = ${rootType};
`;
  }
  return interfaces.reverse().join("\n\n") + "\n";
}
function jsonToJsonSchema(data, title = "Root") {
  const build = (val) => {
    if (val === null) return { type: "null" };
    if (typeof val === "string") return { type: "string" };
    if (typeof val === "boolean") return { type: "boolean" };
    if (typeof val === "number") return { type: Number.isInteger(val) ? "integer" : "number" };
    if (Array.isArray(val)) {
      if (!val.length) return { type: "array", items: {} };
      const first = build(val[0]);
      return { type: "array", items: first };
    }
    if (typeof val === "object") {
      const properties = {};
      const required = Object.keys(val);
      for (const [k, v] of Object.entries(val)) {
        properties[k] = build(v);
      }
      return { type: "object", properties, required, additionalProperties: false };
    }
    return {};
  };
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    title,
    ...build(data)
  };
}
function yamlScalar(val) {
  if (val === null) return "null";
  if (typeof val === "boolean" || typeof val === "number") return String(val);
  const s = String(val);
  if (!s || /^[\s-?:,[\]{}#&*!|>'"%@`]|[:\n\r]|^(true|false|null|yes|no|~|\d+(\.\d+)?)$/i.test(s)) {
    return JSON.stringify(s);
  }
  return s;
}
function jsonToYaml(val, indent = 0) {
  const pad = "  ".repeat(indent);
  if (val === null || typeof val !== "object") return yamlScalar(val);
  if (Array.isArray(val)) {
    if (!val.length) return "[]";
    return val.map((item) => {
      if (item !== null && typeof item === "object") {
        const inner = jsonToYaml(item, indent + 1);
        const firstNl = inner.indexOf("\n");
        if (firstNl < 0) return `${pad}- ${inner.trim()}`;
        const lines = inner.split("\n");
        return `${pad}- ${lines[0].trim()}
${lines.slice(1).join("\n")}`;
      }
      return `${pad}- ${yamlScalar(item)}`;
    }).join("\n");
  }
  const entries = Object.entries(val);
  if (!entries.length) return "{}";
  return entries.map(([k, v]) => {
    const key = /^[A-Za-z0-9_.-]+$/.test(k) ? k : JSON.stringify(k);
    if (v !== null && typeof v === "object") {
      if (Array.isArray(v) && !v.length || !Array.isArray(v) && !Object.keys(v).length) {
        return `${pad}${key}: ${Array.isArray(v) ? "[]" : "{}"}`;
      }
      return `${pad}${key}:
${jsonToYaml(v, indent + 1)}`;
    }
    return `${pad}${key}: ${yamlScalar(v)}`;
  }).join("\n");
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-json-schema-lab";
var TAB_KIND = "json-schema-lab";
var inject = ["slots"];
var SAMPLE_JSON = JSON.stringify({
  service: "win-ai-gateway",
  version: "0.2.0",
  tiers: [
    { name: "L0", device: "NPU", active: true },
    { name: "L1", device: "GPU", active: false, ttlSeconds: 180 }
  ]
}, null, 2);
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
function BracesIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5c0 1.1.9 2 2 2h1" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M16 21h1a2 2 0 0 0 2-2v-5c0-1.1.9-2 2-2a2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1" })
  ] });
}
function JsonLabPanel({ onClose }) {
  const [input, setInput] = (0, import_react.useState)(SAMPLE_JSON);
  const [mode, setMode] = (0, import_react.useState)("ts");
  const [rootName, setRootName] = (0, import_react.useState)("GatewayStatus");
  const [pathExpr, setPathExpr] = (0, import_react.useState)("$.tiers[*].device");
  const [notice, setNotice] = (0, import_react.useState)("");
  const result = (0, import_react.useMemo)(() => {
    try {
      const parsed = JSON.parse(input);
      if (mode === "format") return { ok: true, out: formatJson(parsed, { sortKeys: false }) };
      if (mode === "sort") return { ok: true, out: formatJson(parsed, { sortKeys: true }) };
      if (mode === "minify") return { ok: true, out: minifyJson(parsed) };
      if (mode === "ts") return { ok: true, out: jsonToTypeScript(parsed, rootName || "Root") };
      if (mode === "schema") return { ok: true, out: JSON.stringify(jsonToJsonSchema(parsed, rootName || "Root"), null, 2) };
      if (mode === "yaml") return { ok: true, out: jsonToYaml(parsed) };
      if (mode === "query") {
        const matches = queryJsonPath(parsed, pathExpr);
        return { ok: true, out: `// ${matches.length} match(es)
${JSON.stringify(matches, null, 2)}` };
      }
      return { ok: true, out: "" };
    } catch (err) {
      return { ok: false, out: `Error: ${err.message}` };
    }
  }, [input, mode, rootName, pathExpr]);
  const copyOut = async () => {
    if (!result.ok) return;
    try {
      await navigator.clipboard.writeText(result.out);
      setNotice(`Copied ${mode.toUpperCase()} output.`);
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "jsl-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "jsl-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "JSON & Schema Lab" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "jsl-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: copyOut, className: "jsl-primary", children: "Copy Output" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "jsl-modes", children: [
      ["ts", "TypeScript"],
      ["schema", "JSON Schema"],
      ["yaml", "YAML"],
      ["query", "JSONPath"],
      ["format", "Format"],
      ["sort", "Sort Keys"],
      ["minify", "Minify"]
    ].map(([k, label]) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", "aria-pressed": mode === k, onClick: () => setMode(k), children: label }, k)) }),
    (mode === "ts" || mode === "schema") && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "jsl-row", style: { marginBottom: 6 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", { children: "Root type:" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "jsl-input", value: rootName, onChange: (e) => setRootName(e.target.value) })
    ] }),
    mode === "query" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "jsl-row", style: { marginBottom: 6 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", { children: "JSONPath:" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "jsl-input", value: pathExpr, onChange: (e) => setPathExpr(e.target.value), placeholder: "$.items[*].id or $..name" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 6, value: input, onChange: (e) => setInput(e.target.value), placeholder: "Paste JSON here..." }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: `jsl-out ${result.ok ? "" : "bad"}`, children: result.out }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "jsl-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "jsl-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "jsl-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(JsonLabPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "jsl-tbtn", title: "JSON & Schema Lab", "aria-label": "JSON & Schema Lab", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(BracesIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = '.jsl-panel { padding:12px; color:#e6edf8; font:12px/1.5 system-ui,-apple-system,sans-serif; }\n.jsl-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }\n.jsl-row { display:flex; align-items:center; gap:6px; }\n.jsl-modes { display:flex; gap:5px; flex-wrap:wrap; margin-bottom:8px; }\n.jsl-panel button { padding:4px 8px; border-radius:6px; border:1px solid #ffffff24; background:#192338; color:#e6edf8; cursor:pointer; font-size:11px; }\n.jsl-modes button[aria-pressed="true"], .jsl-primary { background:#2563eb33!important; border-color:#60a5fa88!important; color:#bfdbfe!important; }\n.jsl-input, .jsl-panel textarea { background:#0e1524; color:#e6edf8; border:1px solid #ffffff28; border-radius:6px; padding:6px 8px; font:11px/1.45 ui-monospace,Consolas,monospace; box-sizing:border-box; }\n.jsl-input { flex:1; }\n.jsl-panel textarea { width:100%; resize:vertical; margin-bottom:8px; }\n.jsl-out { background:#0a0f1a; border:1px solid #ffffff1c; border-radius:8px; padding:9px; margin:0; max-height:240px; overflow:auto; white-space:pre-wrap; font:11px/1.5 ui-monospace,Consolas,monospace; color:#cbd5e1; }\n.jsl-out.bad { border-color:#f8717166; color:#fecaca; background:#231217; }\n.jsl-notice { margin-top:8px; padding:6px 8px; border-radius:6px; background:#1c2940; color:#93c5fd; font-size:11px; }\n.jsl-mask { position:fixed; inset:0; z-index:9998; background:#00000070; display:grid; place-items:center; padding:16px; }\n.jsl-modal { width:min(680px,100%); background:#0f1624; border:1px solid #2b3a59; border-radius:12px; box-shadow:0 16px 48px #000a; }\n.jsl-tbtn { width:28px; height:28px; display:inline-grid; place-items:center; border:0; border-radius:6px; background:transparent; color:inherit; cursor:pointer; }\n.jsl-tbtn:hover { background:#ffffff14; }\n';
    document.head.appendChild(style);
    return () => style.remove();
  }, "json-schema-lab: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "JSON Lab",
      guide: [{ id: "json-schema-lab", order: 25, title: () => "JSON & Schema Lab", description: () => "JSONPath, TypeScript interface & JSON Schema generator + YAML converter", icon: BracesIcon }]
    });
  }, "json-schema-lab: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(JsonLabPanel, {})
  )), "json-schema-lab: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "json-schema-lab-modal", order: 47, inject: () => ({ store }) },
    ModalHost
  )), "json-schema-lab: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "json-schema-lab-trigger", order: 76, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "json-schema-lab: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

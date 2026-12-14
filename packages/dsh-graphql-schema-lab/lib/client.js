window.__ModuleLoader__.load({id:"dsh-graphql-schema-lab",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/gql-core.mjs
var BUILTIN_SCALARS = /* @__PURE__ */ new Set(["ID", "String", "Int", "Float", "Boolean"]);
function stripCommentsAndDocs(sdl) {
  let out = String(sdl ?? "").replace(/"""[\s\S]*?"""/g, " ");
  out = out.replace(/#[^\n]*/g, "");
  return out;
}
function unwrapTypeName(typeExpr) {
  return String(typeExpr ?? "").replace(/[\[\]!\s]/g, "");
}
function parseArgs(argBlock) {
  if (!argBlock || !argBlock.trim()) return [];
  const args = [];
  const re = /([A-Za-z_][A-Za-z0-9_]*)\s*:\s*([A-Za-z0-9_\[\]!]+)/g;
  let m;
  while ((m = re.exec(argBlock)) !== null) {
    args.push({ name: m[1], type: m[2], baseType: unwrapTypeName(m[2]) });
  }
  return args;
}
function parseFields(body) {
  const fields = [];
  const clean = body.replace(/@[A-Za-z_][A-Za-z0-9_]*(?:\([^)]*\))?/g, " ");
  const re = /([A-Za-z_][A-Za-z0-9_]*)\s*(?:\(([\s\S]*?)\))?\s*:\s*([A-Za-z0-9_\[\]!]+)/g;
  let m;
  while ((m = re.exec(clean)) !== null) {
    fields.push({
      name: m[1],
      args: parseArgs(m[2] ?? ""),
      returnType: m[3],
      baseReturnType: unwrapTypeName(m[3])
    });
  }
  return fields;
}
function parseGraphqlSdl(rawSdl) {
  const src = stripCommentsAndDocs(rawSdl);
  const definitions = [];
  const seenNames = /* @__PURE__ */ new Set();
  const warnings = [];
  for (const m2 of src.matchAll(/\bscalar\s+([A-Za-z_][A-Za-z0-9_]*)/g)) {
    const name = m2[1];
    if (seenNames.has(name)) warnings.push(`Duplicate definition: ${name}`);
    seenNames.add(name);
    definitions.push({ kind: "scalar", name, fields: [], values: [], members: [] });
  }
  for (const m2 of src.matchAll(/\bunion\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*([^\n{}]+)/g)) {
    const name = m2[1];
    const members = m2[2].split("|").map((s) => s.trim()).filter(Boolean);
    if (seenNames.has(name)) warnings.push(`Duplicate definition: ${name}`);
    seenNames.add(name);
    definitions.push({ kind: "union", name, fields: [], values: [], members });
  }
  const blockRe = /\b(type|input|interface|enum)\s+([A-Za-z_][A-Za-z0-9_]*)(?:\s+implements\s+([A-Za-z0-9_&\s]+))?\s*\{([\s\S]*?)\}/g;
  let m;
  while ((m = blockRe.exec(src)) !== null) {
    const [, kind, name, implRaw, body] = m;
    if (seenNames.has(name)) warnings.push(`Duplicate definition: ${name}`);
    seenNames.add(name);
    if (kind === "enum") {
      const values = body.split(/[\s,]+/).map((s) => s.trim()).filter((s) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(s));
      definitions.push({ kind, name, fields: [], values, members: [] });
    } else {
      const fields = parseFields(body);
      const implementsList = implRaw ? implRaw.split("&").map((s) => s.trim()).filter(Boolean) : [];
      if (!fields.length) warnings.push(`Empty ${kind} block: ${name}`);
      definitions.push({ kind, name, implements: implementsList, fields, values: [], members: [] });
    }
  }
  const known = /* @__PURE__ */ new Set([...BUILTIN_SCALARS, ...seenNames]);
  for (const def of definitions) {
    for (const f of def.fields) {
      if (f.baseReturnType && !known.has(f.baseReturnType)) {
        warnings.push(`Unknown return type "${f.baseReturnType}" on ${def.name}.${f.name}`);
      }
      for (const a of f.args) {
        if (a.baseType && !known.has(a.baseType)) {
          warnings.push(`Unknown arg type "${a.baseType}" on ${def.name}.${f.name}(${a.name})`);
        }
      }
    }
    for (const mem of def.members) {
      if (!known.has(mem)) warnings.push(`Unknown union member "${mem}" in ${def.name}`);
    }
  }
  const byName = new Map(definitions.map((d) => [d.name, d]));
  const ops = [];
  for (const [rootType, opKind] of [["Query", "query"], ["Mutation", "mutation"], ["Subscription", "subscription"]]) {
    const def = byName.get(rootType);
    if (!def) continue;
    for (const f of def.fields) {
      ops.push({ opKind, rootType, field: f });
    }
  }
  const counts = {
    types: definitions.filter((d) => d.kind === "type").length,
    inputs: definitions.filter((d) => d.kind === "input").length,
    interfaces: definitions.filter((d) => d.kind === "interface").length,
    enums: definitions.filter((d) => d.kind === "enum").length,
    unions: definitions.filter((d) => d.kind === "union").length,
    scalars: definitions.filter((d) => d.kind === "scalar").length,
    operations: ops.length
  };
  return { definitions, operations: ops, counts, warnings };
}
function sampleScalarValue(baseType, byName) {
  if (baseType === "ID") return "id_123";
  if (baseType === "String") return "sample";
  if (baseType === "Int") return 10;
  if (baseType === "Float") return 12.5;
  if (baseType === "Boolean") return true;
  const def = byName.get(baseType);
  if (!def) return null;
  if (def.kind === "enum") return def.values[0] ?? "ENUM_VALUE";
  if (def.kind === "scalar") return "2026-01-01T00:00:00Z";
  if (def.kind === "input") {
    const obj = {};
    for (const f of def.fields) {
      obj[f.name] = f.returnType.startsWith("[") ? [sampleScalarValue(f.baseReturnType, byName)] : sampleScalarValue(f.baseReturnType, byName);
    }
    return obj;
  }
  return null;
}
function buildSelection(typeName, byName, depth, maxDepth, visited) {
  const def = byName.get(typeName);
  if (!def || def.kind !== "type" && def.kind !== "interface") return "";
  if (depth >= maxDepth || visited.has(typeName)) return "";
  const nextVisited = new Set(visited);
  nextVisited.add(typeName);
  const indent = "  ".repeat(depth + 2);
  const lines = [];
  for (const f of def.fields) {
    const target = byName.get(f.baseReturnType);
    if (target && (target.kind === "type" || target.kind === "interface")) {
      const sub = buildSelection(target.name, byName, depth + 1, maxDepth, nextVisited);
      if (sub) lines.push(`${indent}${f.name} {
${sub}
${indent}}`);
    } else {
      lines.push(`${indent}${f.name}`);
    }
  }
  return lines.join("\n");
}
function generateOperationSkeleton(parsed, opIndex = 0, maxDepth = 2) {
  const op = parsed.operations[opIndex];
  if (!op) return { query: "", variables: {} };
  const byName = new Map(parsed.definitions.map((d) => [d.name, d]));
  const f = op.field;
  const opName = f.name.charAt(0).toUpperCase() + f.name.slice(1);
  const varDefs = f.args.length ? `(${f.args.map((a) => `$${a.name}: ${a.type}`).join(", ")})` : "";
  const callArgs = f.args.length ? `(${f.args.map((a) => `${a.name}: $${a.name}`).join(", ")})` : "";
  const selection = buildSelection(f.baseReturnType, byName, 0, maxDepth, /* @__PURE__ */ new Set());
  const body = selection ? `${f.name}${callArgs} {
${selection}
  }` : `${f.name}${callArgs}`;
  const query = `${op.opKind} ${opName}${varDefs} {
  ${body}
}`;
  const variables = {};
  for (const a of f.args) {
    variables[a.name] = a.type.startsWith("[") ? [sampleScalarValue(a.baseType, byName)] : sampleScalarValue(a.baseType, byName);
  }
  return { query, variables };
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-graphql-schema-lab";
var TAB_KIND = "graphql-schema-lab";
var inject = ["slots"];
var SAMPLE_SDL = `scalar DateTime

enum Role {
  ADMIN
  MEMBER
}

type User {
  id: ID!
  name: String!
  role: Role!
  posts: [Post!]!
}

type Post {
  id: ID!
  title: String!
  createdAt: DateTime!
  author: User!
}

input CreatePostInput {
  title: String!
  authorId: ID!
}

type Query {
  user(id: ID!): User
  posts(limit: Int): [Post!]!
}

type Mutation {
  createPost(input: CreatePostInput!): Post!
}`;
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
function GraphIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polygon", { points: "12 2 21 7 21 17 12 22 3 17 3 7" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "12", cy: "12", r: "2.2" })
  ] });
}
function GraphqlPanel({ onClose }) {
  const [sdl, setSdl] = (0, import_react.useState)(SAMPLE_SDL);
  const [selectedOp, setSelectedOp] = (0, import_react.useState)(0);
  const [notice, setNotice] = (0, import_react.useState)("");
  const parsed = (0, import_react.useMemo)(() => parseGraphqlSdl(sdl), [sdl]);
  const safeIdx = Math.min(selectedOp, Math.max(0, parsed.operations.length - 1));
  const skeleton = (0, import_react.useMemo)(() => generateOperationSkeleton(parsed, safeIdx, 2), [parsed, safeIdx]);
  const copyQuery = async () => {
    if (!skeleton.query) return;
    try {
      await navigator.clipboard.writeText(skeleton.query);
      setNotice("Copied GraphQL operation skeleton.");
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "gql-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "gql-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "GraphQL Schema Lab" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "gql-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "gql-primary", onClick: copyQuery, children: "Copy Query" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 8, value: sdl, onChange: (e) => setSdl(e.target.value), spellCheck: false }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "gql-stats", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
        "Types: ",
        parsed.counts.types
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
        "Inputs: ",
        parsed.counts.inputs
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
        "Enums: ",
        parsed.counts.enums
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
        "Ops: ",
        parsed.counts.operations
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: parsed.warnings.length ? "gql-warn" : "gql-ok", children: parsed.warnings.length ? `${parsed.warnings.length} warning(s)` : "Schema OK" })
    ] }),
    parsed.warnings.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "gql-warnbox", children: parsed.warnings.join(" \xB7 ") }),
    parsed.operations.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "gql-chips", children: parsed.operations.map((op, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
        "button",
        {
          type: "button",
          className: i === safeIdx ? "gql-primary" : "",
          onClick: () => setSelectedOp(i),
          children: [
            op.opKind,
            ": ",
            op.field.name
          ]
        },
        `${op.opKind}-${op.field.name}`
      )) }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "gql-pre", children: skeleton.query }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "gql-pre", children: JSON.stringify(skeleton.variables, null, 2) })
    ] }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "gql-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "gql-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "gql-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(GraphqlPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "gql-tbtn", title: "Offline GraphQL SDL Explorer & Query Generator", "aria-label": "GraphQL Lab", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(GraphIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".gql-tbtn {\n  display: inline-flex; align-items: center; justify-content: center;\n  width: 28px; height: 28px; border: 0; border-radius: 6px;\n  background: transparent; color: inherit; cursor: pointer;\n}\n.gql-tbtn:hover { background: rgba(128,128,128,.16); }\n.gql-mask {\n  position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;\n  background: rgba(10,12,18,.56); backdrop-filter: blur(2px);\n}\n.gql-modal {\n  width: min(760px, 94vw); max-height: 86vh; overflow: auto; border-radius: 12px;\n  background: var(--bg-primary, #14171f); color: var(--text-primary, #e7eaf0);\n  border: 1px solid rgba(148,163,184,.25); padding: 14px;\n}\n.gql-panel { display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; }\n.gql-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }\n.gql-row, .gql-chips { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }\n.gql-panel textarea {\n  width: 100%; box-sizing: border-box; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n  font-size: 12px; padding: 8px; border-radius: 6px; border: 1px solid rgba(148,163,184,.28);\n  background: rgba(15,23,42,.38); color: inherit; resize: vertical;\n}\n.gql-panel button {\n  border: 1px solid rgba(148,163,184,.3); border-radius: 6px; padding: 3px 9px;\n  background: rgba(148,163,184,.12); color: inherit; cursor: pointer; font-size: 12px;\n}\n.gql-panel button.gql-primary { background: #2563eb; border-color: #2563eb; color: #fff; }\n.gql-stats { display: flex; flex-wrap: wrap; gap: 10px; font-size: 12px; }\n.gql-ok { color: #22c55e; font-weight: 600; }\n.gql-warn { color: #f59e0b; font-weight: 600; }\n.gql-warnbox { padding: 6px 8px; border-radius: 6px; background: rgba(245,158,11,.15); color: #fbbf24; font-size: 11.5px; }\n.gql-pre {\n  margin: 0; padding: 8px 10px; border-radius: 8px; max-height: 220px; overflow: auto;\n  background: rgba(15,23,42,.5); border: 1px solid rgba(148,163,184,.2);\n  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.5px;\n}\n.gql-notice { font-size: 11.5px; color: #38bdf8; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "graphql-schema-lab: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "GraphQL Lab",
      guide: [{ id: "graphql-schema-lab", order: 49, title: () => "GraphQL Schema Lab", description: () => "Offline GraphQL SDL explorer, type linter & operation generator", icon: GraphIcon }]
    });
  }, "graphql-schema-lab: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(GraphqlPanel, {})
  )), "graphql-schema-lab: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "graphql-schema-lab-modal", order: 71, inject: () => ({ store }) },
    ModalHost
  )), "graphql-schema-lab: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "graphql-schema-lab-trigger", order: 52, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "graphql-schema-lab: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

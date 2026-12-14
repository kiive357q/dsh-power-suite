window.__ModuleLoader__.load({id:"dsh-protobuf-schema-lab",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/proto-core.mjs
var PROTO_TO_TS = {
  double: "number",
  float: "number",
  int32: "number",
  uint32: "number",
  sint32: "number",
  fixed32: "number",
  sfixed32: "number",
  int64: "string",
  uint64: "string",
  sint64: "string",
  fixed64: "string",
  sfixed64: "string",
  bool: "boolean",
  string: "string",
  bytes: "Uint8Array"
};
function stripComments(src) {
  return String(src ?? "").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\/\/[^\n]*/g, "");
}
function parseProtoSchema(rawSource) {
  const src = stripComments(rawSource);
  const syntax = (src.match(/\bsyntax\s*=\s*["']([^"']+)["']\s*;/) || [])[1] || "proto2";
  const pkg = (src.match(/\bpackage\s+([A-Za-z0-9_.]+)\s*;/) || [])[1] || "";
  const messages = [];
  const enums = [];
  const services = [];
  const warnings = [];
  for (const m of src.matchAll(/\bmessage\s+([A-Za-z_][A-Za-z0-9_]*)\s*\{([^{}]*)\}/g)) {
    const [, name, body] = m;
    const fields = [];
    const seenTags = /* @__PURE__ */ new Set();
    const seenNames = /* @__PURE__ */ new Set();
    for (const stmt of body.split(";")) {
      const s = stmt.trim();
      if (!s || s.startsWith("reserved ") || s.startsWith("option ")) continue;
      const mapMatch = /^map<\s*([A-Za-z0-9_]+)\s*,\s*([A-Za-z0-9_.]+)\s*>\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(\d+)/.exec(s);
      if (mapMatch) {
        const tag2 = Number(mapMatch[4]);
        fields.push({ name: mapMatch[3], type: `map<${mapMatch[1]},${mapMatch[2]}>`, keyType: mapMatch[1], valType: mapMatch[2], repeated: false, optional: false, isMap: true, tag: tag2 });
        if (seenTags.has(tag2)) warnings.push(`${name}: duplicate field number ${tag2}`);
        seenTags.add(tag2);
        if (seenNames.has(mapMatch[3])) warnings.push(`${name}: duplicate field name "${mapMatch[3]}"`);
        seenNames.add(mapMatch[3]);
        continue;
      }
      const fMatch = /^(?:(repeated|optional|required)\s+)?([A-Za-z_][A-Za-z0-9_.]*)\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(\d+)/.exec(s);
      if (!fMatch) continue;
      const [, mod, type, fName, tagStr] = fMatch;
      const tag = Number(tagStr);
      if (tag <= 0 || tag > 536870911) warnings.push(`${name}.${fName}: field tag ${tag} out of valid range (1..536870911)`);
      if (tag >= 19e3 && tag <= 19999) warnings.push(`${name}.${fName}: field tag ${tag} is reserved by Protobuf implementation (19000-19999)`);
      if (seenTags.has(tag)) warnings.push(`${name}: duplicate field number ${tag}`);
      seenTags.add(tag);
      if (seenNames.has(fName)) warnings.push(`${name}: duplicate field name "${fName}"`);
      seenNames.add(fName);
      fields.push({
        name: fName,
        type,
        repeated: mod === "repeated",
        optional: mod === "optional",
        isMap: false,
        tag
      });
    }
    messages.push({ name, fields });
  }
  for (const m of src.matchAll(/\benum\s+([A-Za-z_][A-Za-z0-9_]*)\s*\{([^{}]*)\}/g)) {
    const [, name, body] = m;
    const values = [];
    for (const stmt of body.split(";")) {
      const vm = /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(-?\d+)/.exec(stmt.trim());
      if (vm) values.push({ name: vm[1], number: Number(vm[2]) });
    }
    if (syntax === "proto3" && values.length && values[0].number !== 0) {
      warnings.push(`Enum ${name}: proto3 requires first enum value to be 0 (got ${values[0].number})`);
    }
    enums.push({ name, values });
  }
  for (const m of src.matchAll(/\bservice\s+([A-Za-z_][A-Za-z0-9_]*)\s*\{([^{}]*)\}/g)) {
    const [, name, body] = m;
    const rpcs = [];
    const rpcRe = /\brpc\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(\s*(stream\s+)?([A-Za-z0-9_.]+)\s*\)\s*returns\s*\(\s*(stream\s+)?([A-Za-z0-9_.]+)\s*\)/g;
    let rm;
    while ((rm = rpcRe.exec(body)) !== null) {
      rpcs.push({
        name: rm[1],
        reqStream: Boolean(rm[2]),
        reqType: rm[3],
        resStream: Boolean(rm[4]),
        resType: rm[5]
      });
    }
    services.push({ name, rpcs });
  }
  return { syntax, package: pkg, messages, enums, services, warnings };
}
function mapType(protoType) {
  return PROTO_TO_TS[protoType] || protoType;
}
function emitTypeScriptFromProto(parsed) {
  const blocks = [];
  for (const en of parsed.enums) {
    const union = en.values.map((v) => JSON.stringify(v.name)).join(" | ") || "never";
    blocks.push(`export type ${en.name} = ${union};`);
  }
  for (const msg of parsed.messages) {
    const lines = [`export interface ${msg.name} {`];
    for (const f of msg.fields) {
      let tsType;
      if (f.isMap) tsType = `Record<${mapType(f.keyType)}, ${mapType(f.valType)}>`;
      else tsType = mapType(f.type) + (f.repeated ? "[]" : "");
      lines.push(`  ${f.name}${f.optional ? "?" : ""}: ${tsType};`);
    }
    lines.push("}");
    blocks.push(lines.join("\n"));
  }
  return blocks.join("\n\n");
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-protobuf-schema-lab";
var TAB_KIND = "protobuf-schema-lab";
var inject = ["slots"];
var SAMPLE_PROTO = `syntax = "proto3";
package gateway.v1;

enum Tier {
  TIER_UNSPECIFIED = 0;
  TIER_FAST = 1;
  TIER_PRO = 2;
}

message ChatRequest {
  string session_id = 1;
  repeated string messages = 2;
  Tier tier = 3;
  map<string, string> metadata = 4;
}

message ChatReply {
  string reply = 1;
  int64 tokens_used = 2;
}

service InferenceService {
  rpc Complete (ChatRequest) returns (ChatReply);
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
function CubeIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polyline", { points: "3.27 6.96 12 12.01 20.73 6.96" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "12", y1: "22.08", x2: "12", y2: "12" })
  ] });
}
function ProtoLabPanel({ onClose }) {
  const [proto, setProto] = (0, import_react.useState)(SAMPLE_PROTO);
  const [notice, setNotice] = (0, import_react.useState)("");
  const parsed = (0, import_react.useMemo)(() => parseProtoSchema(proto), [proto]);
  const ts = (0, import_react.useMemo)(() => emitTypeScriptFromProto(parsed), [parsed]);
  const copyTs = async () => {
    try {
      await navigator.clipboard.writeText(ts);
      setNotice("Copied generated TypeScript definitions.");
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "pro-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "pro-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Protobuf Schema Lab" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "pro-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "pro-primary", onClick: copyTs, children: "Copy TS" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 9, value: proto, onChange: (e) => setProto(e.target.value), spellCheck: false }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "pro-stats", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
        "Syntax: ",
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: parsed.syntax })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
        "Messages: ",
        parsed.messages.length
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
        "Enums: ",
        parsed.enums.length
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
        "Services: ",
        parsed.services.length
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: parsed.warnings.length ? "pro-warn" : "pro-ok", children: parsed.warnings.length ? `${parsed.warnings.length} issue(s)` : "Valid Tags" })
    ] }),
    parsed.warnings.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "pro-warnbox", children: parsed.warnings.join(" \xB7 ") }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "pro-pre", children: ts }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "pro-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "pro-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "pro-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ProtoLabPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "pro-tbtn", title: "Offline Protobuf (.proto) Linter & TypeScript Emitter", "aria-label": "Protobuf Lab", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CubeIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".pro-tbtn {\n  display: inline-flex; align-items: center; justify-content: center;\n  width: 28px; height: 28px; border: 0; border-radius: 6px;\n  background: transparent; color: inherit; cursor: pointer;\n}\n.pro-tbtn:hover { background: rgba(128,128,128,.16); }\n.pro-mask {\n  position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;\n  background: rgba(10,12,18,.56); backdrop-filter: blur(2px);\n}\n.pro-modal {\n  width: min(740px, 94vw); max-height: 86vh; overflow: auto; border-radius: 12px;\n  background: var(--bg-primary, #14171f); color: var(--text-primary, #e7eaf0);\n  border: 1px solid rgba(148,163,184,.25); padding: 14px;\n}\n.pro-panel { display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; }\n.pro-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }\n.pro-row { display: flex; align-items: center; gap: 6px; }\n.pro-panel textarea {\n  width: 100%; box-sizing: border-box; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n  font-size: 12px; padding: 8px; border-radius: 6px; border: 1px solid rgba(148,163,184,.28);\n  background: rgba(15,23,42,.38); color: inherit;\n}\n.pro-panel button {\n  border: 1px solid rgba(148,163,184,.3); border-radius: 6px; padding: 3px 9px;\n  background: rgba(148,163,184,.12); color: inherit; cursor: pointer; font-size: 12px;\n}\n.pro-panel button.pro-primary { background: #2563eb; border-color: #2563eb; color: #fff; }\n.pro-stats { display: flex; flex-wrap: wrap; gap: 10px; font-size: 12px; }\n.pro-ok { color: #22c55e; font-weight: 600; }\n.pro-warn { color: #f59e0b; font-weight: 600; }\n.pro-warnbox { padding: 6px 8px; border-radius: 6px; background: rgba(245,158,11,.15); color: #fbbf24; font-size: 11.5px; }\n.pro-pre {\n  margin: 0; padding: 10px; border-radius: 8px; max-height: 280px; overflow: auto;\n  background: rgba(15,23,42,.5); border: 1px solid rgba(148,163,184,.2);\n  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.5px;\n}\n.pro-notice { font-size: 11.5px; color: #38bdf8; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "protobuf-schema-lab: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "Protobuf Lab",
      guide: [{ id: "protobuf-schema-lab", order: 61, title: () => "Protobuf Schema Lab", description: () => ".proto tag conflict linter, gRPC RPC inspector & TypeScript generator", icon: CubeIcon }]
    });
  }, "protobuf-schema-lab: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ProtoLabPanel, {})
  )), "protobuf-schema-lab: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "protobuf-schema-lab-modal", order: 83, inject: () => ({ store }) },
    ModalHost
  )), "protobuf-schema-lab: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "protobuf-schema-lab-trigger", order: 40, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "protobuf-schema-lab: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

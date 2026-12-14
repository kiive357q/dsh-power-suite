window.__ModuleLoader__.load({id:"dsh-json-diff-patch",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/jdiff-core.mjs
function escapePointer(token) {
  return String(token).replaceAll("~", "~0").replaceAll("/", "~1");
}
function isPlainObj(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}
function diffJson(left, right, basePath = "") {
  const ops = [];
  if (Object.is(left, right)) return ops;
  if (Array.isArray(left) && Array.isArray(right)) {
    const minLen = Math.min(left.length, right.length);
    for (let i = 0; i < minLen; i += 1) {
      ops.push(...diffJson(left[i], right[i], `${basePath}/${i}`));
    }
    if (right.length > left.length) {
      for (let i = left.length; i < right.length; i += 1) {
        ops.push({ op: "add", path: `${basePath}/${i}`, value: right[i] });
      }
    } else if (left.length > right.length) {
      for (let i = left.length - 1; i >= right.length; i -= 1) {
        ops.push({ op: "remove", path: `${basePath}/${i}`, oldValue: left[i] });
      }
    }
    return ops;
  }
  if (isPlainObj(left) && isPlainObj(right)) {
    const keys = [.../* @__PURE__ */ new Set([...Object.keys(left), ...Object.keys(right)])].sort();
    for (const k of keys) {
      const p = `${basePath}/${escapePointer(k)}`;
      const inL = Object.hasOwn(left, k);
      const inR = Object.hasOwn(right, k);
      if (!inL && inR) {
        ops.push({ op: "add", path: p, value: right[k] });
      } else if (inL && !inR) {
        ops.push({ op: "remove", path: p, oldValue: left[k] });
      } else {
        ops.push(...diffJson(left[k], right[k], p));
      }
    }
    return ops;
  }
  ops.push({ op: "replace", path: basePath || "/", oldValue: left, value: right });
  return ops;
}
function toRfc6902Patch(ops) {
  return (Array.isArray(ops) ? ops : []).map(({ op, path, value }) => op === "remove" ? { op, path } : { op, path, value });
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-json-diff-patch";
var TAB_KIND = "json-diff-patch";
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
function PatchIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M16 3h5v5M8 21H3v-5M21 3l-7 7M3 21l7-7" }) });
}
function JsonDiffPanel({ onClose }) {
  const [left, setLeft] = (0, import_react.useState)('{\n  "version": "0.1.0",\n  "mode": "balanced",\n  "ports": [4000, 4010]\n}');
  const [right, setRight] = (0, import_react.useState)('{\n  "mode": "strict",\n  "version": "0.2.0",\n  "ports": [4000, 4010, 8000],\n  "audit": true\n}');
  const [notice, setNotice] = (0, import_react.useState)("");
  const res = (0, import_react.useMemo)(() => {
    try {
      const ops = diffJson(JSON.parse(left), JSON.parse(right));
      return { ok: true, ops, patch: JSON.stringify(toRfc6902Patch(ops), null, 2) };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }, [left, right]);
  const copyPatch = async () => {
    if (!res.ok) return;
    try {
      await navigator.clipboard.writeText(res.patch);
      setNotice(`Copied RFC 6902 JSON Patch (${res.ops.length} op(s)).`);
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "jdp-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "jdp-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Semantic JSON Diff" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "jdp-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "jdp-primary", onClick: copyPatch, children: "Copy RFC 6902" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "jdp-grid2", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 6, value: left, onChange: (e) => setLeft(e.target.value), spellCheck: false }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 6, value: right, onChange: (e) => setRight(e.target.value), spellCheck: false })
    ] }),
    !res.ok ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "jdp-err", children: [
      "Parse error: ",
      res.error
    ] }) : !res.ops.length ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "jdp-ok", children: "Semantically identical (key order ignored)." }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "jdp-list", children: res.ops.map((o, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: `jdp-op op-${o.op}`, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: o.op.toUpperCase() }),
        " ",
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: o.path }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: o.op === "replace" ? `${JSON.stringify(o.oldValue)} \u2192 ${JSON.stringify(o.value)}` : o.op === "add" ? JSON.stringify(o.value) : JSON.stringify(o.oldValue) })
      ] }, i)) }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "jdp-pre", children: res.patch })
    ] }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "jdp-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "jdp-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "jdp-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(JsonDiffPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "jdp-tbtn", title: "Semantic JSON Diff & RFC 6902 Patch", "aria-label": "JSON Diff", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PatchIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".jdp-panel { padding:12px; color:#e6edf8; font:12px/1.5 system-ui,-apple-system,sans-serif; }\n.jdp-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }\n.jdp-row { display:flex; align-items:center; gap:6px; }\n.jdp-grid2 { display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-bottom:8px; }\n.jdp-panel textarea { width:100%; background:#0e1524; color:#e6edf8; border:1px solid #ffffff28; border-radius:6px; padding:6px 8px; font:11px/1.45 ui-monospace,Consolas,monospace; box-sizing:border-box; resize:vertical; }\n.jdp-panel button { padding:4px 8px; border-radius:6px; border:1px solid #ffffff24; background:#192338; color:#e6edf8; cursor:pointer; font-size:11px; }\n.jdp-primary { background:#2563eb33!important; border-color:#60a5fa88!important; color:#bfdbfe!important; }\n.jdp-list { display:flex; flex-direction:column; gap:4px; margin-bottom:8px; max-height:130px; overflow-y:auto; }\n.jdp-op { padding:4px 7px; border-radius:6px; font-size:11px; display:flex; gap:6px; flex-wrap:wrap; background:#121928; border:1px solid #ffffff16; }\n.jdp-op.op-add { border-color:#34d39955; color:#86efac; }\n.jdp-op.op-remove { border-color:#f8717166; color:#fecaca; }\n.jdp-op.op-replace { border-color:#fbbf2466; color:#fde68a; }\n.jdp-ok { padding:8px; border-radius:6px; background:#122b22; color:#86efac; }\n.jdp-err { padding:8px; border-radius:6px; background:#35161e; color:#fecaca; }\n.jdp-pre { background:#0a0f1a; border:1px solid #ffffff1c; border-radius:8px; padding:8px; margin:0; max-height:160px; overflow:auto; font:11px/1.45 ui-monospace,Consolas,monospace; }\n.jdp-notice { margin-top:8px; padding:6px 8px; border-radius:6px; background:#1c2940; color:#93c5fd; font-size:11px; }\n.jdp-mask { position:fixed; inset:0; z-index:9998; background:#00000070; display:grid; place-items:center; padding:16px; }\n.jdp-modal { width:min(720px,100%); background:#0f1624; border:1px solid #2b3a59; border-radius:12px; box-shadow:0 16px 48px #000a; }\n.jdp-tbtn { width:28px; height:28px; display:inline-grid; place-items:center; border:0; border-radius:6px; background:transparent; color:inherit; cursor:pointer; }\n.jdp-tbtn:hover { background:#ffffff14; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "json-diff-patch: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "JSON Diff",
      guide: [{ id: "json-diff-patch", order: 46, title: () => "Semantic JSON Diff", description: () => "Order-independent JSON diff & RFC 6902 JSON Patch generator", icon: PatchIcon }]
    });
  }, "json-diff-patch: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(JsonDiffPanel, {})
  )), "json-diff-patch: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "json-diff-patch-modal", order: 68, inject: () => ({ store }) },
    ModalHost
  )), "json-diff-patch: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "json-diff-patch-trigger", order: 55, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "json-diff-patch: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

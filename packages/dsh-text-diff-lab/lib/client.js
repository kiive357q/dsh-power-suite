window.__ModuleLoader__.load({id:"dsh-text-diff-lab",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/diff-core.mjs
function diffLines(leftText, rightText, { ignoreWhitespace = false } = {}) {
  const norm = (s) => ignoreWhitespace ? s.trim().replace(/\s+/g, " ") : s;
  const a = String(leftText ?? "").split(/\r?\n/);
  const b = String(rightText ?? "").split(/\r?\n/);
  let start = 0;
  while (start < a.length && start < b.length && norm(a[start]) === norm(b[start])) {
    start += 1;
  }
  let endA = a.length - 1;
  let endB = b.length - 1;
  while (endA >= start && endB >= start && norm(a[endA]) === norm(b[endB])) {
    endA -= 1;
    endB -= 1;
  }
  const midA = a.slice(start, endA + 1);
  const midB = b.slice(start, endB + 1);
  const m = midA.length;
  const n = midB.length;
  const ops = [];
  for (let i = 0; i < start; i += 1) {
    ops.push({ type: "eq", leftLn: i + 1, rightLn: i + 1, text: b[i] });
  }
  if (m * n <= 25e4) {
    const dp = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
    for (let i2 = m - 1; i2 >= 0; i2 -= 1) {
      for (let j2 = n - 1; j2 >= 0; j2 -= 1) {
        dp[i2][j2] = norm(midA[i2]) === norm(midB[j2]) ? dp[i2 + 1][j2 + 1] + 1 : Math.max(dp[i2 + 1][j2], dp[i2][j2 + 1]);
      }
    }
    let i = 0, j = 0;
    while (i < m && j < n) {
      if (norm(midA[i]) === norm(midB[j])) {
        ops.push({ type: "eq", leftLn: start + i + 1, rightLn: start + j + 1, text: midB[j] });
        i += 1;
        j += 1;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        ops.push({ type: "del", leftLn: start + i + 1, rightLn: null, text: midA[i] });
        i += 1;
      } else {
        ops.push({ type: "add", leftLn: null, rightLn: start + j + 1, text: midB[j] });
        j += 1;
      }
    }
    while (i < m) {
      ops.push({ type: "del", leftLn: start + i + 1, rightLn: null, text: midA[i++] });
    }
    while (j < n) {
      ops.push({ type: "add", leftLn: null, rightLn: start + j + 1, text: midB[j++] });
    }
  } else {
    for (let i = 0; i < m; i += 1) ops.push({ type: "del", leftLn: start + i + 1, rightLn: null, text: midA[i] });
    for (let j = 0; j < n; j += 1) ops.push({ type: "add", leftLn: null, rightLn: start + j + 1, text: midB[j] });
  }
  const tailLen = a.length - 1 - endA;
  for (let k = 0; k < tailLen; k += 1) {
    ops.push({ type: "eq", leftLn: endA + 2 + k, rightLn: endB + 2 + k, text: b[endB + 1 + k] });
  }
  const additions = ops.filter((o) => o.type === "add").length;
  const deletions = ops.filter((o) => o.type === "del").length;
  const equal = ops.filter((o) => o.type === "eq").length;
  const denom = Math.max(1, a.length + b.length);
  const similarityPct = Number((2 * equal / denom * 100).toFixed(1));
  return { additions, deletions, equal, similarityPct, ops };
}
function formatUnifiedPatch(diff, leftLabel = "left.txt", rightLabel = "right.txt") {
  const lines = [`--- ${leftLabel}`, `+++ ${rightLabel}`];
  for (const op of diff.ops) {
    const p = op.type === "add" ? "+" : op.type === "del" ? "-" : " ";
    lines.push(`${p}${op.text}`);
  }
  return lines.join("\n");
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-text-diff-lab";
var TAB_KIND = "text-diff-lab";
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
function CompareIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "3", y: "4", width: "7", height: "16", rx: "1" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "14", y: "4", width: "7", height: "16", rx: "1" })
  ] });
}
function TextDiffPanel({ onClose }) {
  const [left, setLeft] = (0, import_react.useState)("mode=balanced\nport=4000\ncache=true");
  const [right, setRight] = (0, import_react.useState)("mode=strict\nport=4000\ncache=true\naudit=jsonl");
  const [ignoreWs, setIgnoreWs] = (0, import_react.useState)(false);
  const [onlyChanges, setOnlyChanges] = (0, import_react.useState)(false);
  const [notice, setNotice] = (0, import_react.useState)("");
  const diff = (0, import_react.useMemo)(() => diffLines(left, right, { ignoreWhitespace: ignoreWs }), [left, right, ignoreWs]);
  const visibleOps = onlyChanges ? diff.ops.filter((o) => o.type !== "eq") : diff.ops;
  const copyPatch = async () => {
    try {
      await navigator.clipboard.writeText(formatUnifiedPatch(diff));
      setNotice("Copied unified diff patch.");
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "tdl-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "tdl-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Text Diff Lab" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "tdl-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "tdl-primary", onClick: copyPatch, children: "Copy Patch" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "tdl-grid2", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 5, value: left, onChange: (e) => setLeft(e.target.value), placeholder: "Original text..." }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 5, value: right, onChange: (e) => setRight(e.target.value), placeholder: "Modified text..." })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "tdl-row", style: { justifyContent: "space-between", margin: "6px 0" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "tdl-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked: ignoreWs, onChange: (e) => setIgnoreWs(e.target.checked) }),
          " Ignore WS"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked: onlyChanges, onChange: (e) => setOnlyChanges(e.target.checked) }),
          " Changes Only"
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("small", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("b", { children: [
          diff.similarityPct,
          "%"
        ] }),
        " match \xB7 ",
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "tdl-add", children: [
          "+",
          diff.additions
        ] }),
        " ",
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "tdl-del", children: [
          "-",
          diff.deletions
        ] })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "tdl-out", children: visibleOps.map((op, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: `tdl-line tdl-${op.type}`, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "tdl-ln", children: op.leftLn ?? "" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "tdl-ln", children: op.rightLn ?? "" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("code", { children: [
        op.type === "add" ? "+" : op.type === "del" ? "-" : " ",
        op.text
      ] })
    ] }, i)) }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "tdl-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "tdl-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "tdl-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TextDiffPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "tdl-tbtn", title: "Text Diff Lab", "aria-label": "Text Diff Lab", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CompareIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".tdl-panel { padding:12px; color:#e6edf8; font:12px/1.5 system-ui,-apple-system,sans-serif; }\n.tdl-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }\n.tdl-row { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }\n.tdl-grid2 { display:grid; grid-template-columns:1fr 1fr; gap:6px; }\n.tdl-panel textarea { width:100%; background:#0e1524; color:#e6edf8; border:1px solid #ffffff28; border-radius:6px; padding:6px 8px; font:11px/1.45 ui-monospace,Consolas,monospace; box-sizing:border-box; resize:vertical; }\n.tdl-panel button { padding:4px 8px; border-radius:6px; border:1px solid #ffffff24; background:#192338; color:#e6edf8; cursor:pointer; font-size:11px; }\n.tdl-primary { background:#2563eb33!important; border-color:#60a5fa88!important; color:#bfdbfe!important; }\n.tdl-add { color:#4ade80; }\n.tdl-del { color:#f87171; }\n.tdl-out { background:#0a0f1a; border:1px solid #ffffff1c; border-radius:8px; max-height:240px; overflow:auto; font:11px/1.45 ui-monospace,Consolas,monospace; }\n.tdl-line { display:grid; grid-template-columns:30px 30px 1fr; padding:1px 6px; white-space:pre; }\n.tdl-line.tdl-add { background:#143824; color:#bbf7d0; }\n.tdl-line.tdl-del { background:#3a161c; color:#fecaca; }\n.tdl-ln { color:#64748b; user-select:none; }\n.tdl-notice { margin-top:8px; padding:6px 8px; border-radius:6px; background:#1c2940; color:#93c5fd; font-size:11px; }\n.tdl-mask { position:fixed; inset:0; z-index:9998; background:#00000070; display:grid; place-items:center; padding:16px; }\n.tdl-modal { width:min(740px,100%); background:#0f1624; border:1px solid #2b3a59; border-radius:12px; box-shadow:0 16px 48px #000a; }\n.tdl-tbtn { width:28px; height:28px; display:inline-grid; place-items:center; border:0; border-radius:6px; background:transparent; color:inherit; cursor:pointer; }\n.tdl-tbtn:hover { background:#ffffff14; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "text-diff-lab: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "Text Diff",
      guide: [{ id: "text-diff-lab", order: 34, title: () => "Text Diff Lab", description: () => "Zero-Git LCS text & file comparator with similarity & patch export", icon: CompareIcon }]
    });
  }, "text-diff-lab: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TextDiffPanel, {})
  )), "text-diff-lab: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "text-diff-lab-modal", order: 56, inject: () => ({ store }) },
    ModalHost
  )), "text-diff-lab: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "text-diff-lab-trigger", order: 67, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "text-diff-lab: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

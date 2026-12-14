window.__ModuleLoader__.load({id:"dsh-snippet-runner",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-snippet-runner";
var TAB_KIND = "snippet-runner";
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
function PlayIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polygon", { points: "5 3 19 12 5 21 5 3" }) });
}
function RunnerPanel({ onClose }) {
  const [snippets, setSnippets] = (0, import_react.useState)([]);
  const [title, setTitle] = (0, import_react.useState)("");
  const [code, setCode] = (0, import_react.useState)('const xs = [1, 2, 3, 4, 5];\nconsole.log("sum =", xs.reduce((a, b) => a + b, 0));\nxs.map((x) => x * x)');
  const [output, setOutput] = (0, import_react.useState)(null);
  const [running, setRunning] = (0, import_react.useState)(false);
  const [notice, setNotice] = (0, import_react.useState)("");
  const load = (0, import_react.useCallback)(async () => {
    try {
      const r = await fetch("/snippet-runner-api/snippets").then((x) => x.json());
      if (r.ok) setSnippets(r.snippets || []);
    } catch {
    }
  }, []);
  (0, import_react.useEffect)(() => {
    load();
  }, [load]);
  const runCode = async () => {
    setRunning(true);
    try {
      const r = await fetch("/snippet-runner-api/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, timeoutMs: 1200 })
      }).then((x) => x.json());
      setOutput(r);
    } catch (e) {
      setOutput({ ok: false, error: e.message, logs: [], durationMs: 0 });
    } finally {
      setRunning(false);
    }
  };
  const saveSnippet = async () => {
    if (!title.trim() || !code.trim()) {
      setNotice("Enter a snippet title before saving.");
      return;
    }
    const r = await fetch("/snippet-runner-api/snippets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: title.trim(), code })
    }).then((x) => x.json());
    if (r.ok) {
      setNotice(`Saved "${r.snippet.id}"`);
      setTitle("");
      await load();
    } else {
      setNotice(r.error || "Save failed");
    }
  };
  const deleteSnippet = async (id) => {
    const r = await fetch(`/snippet-runner-api/snippets?id=${encodeURIComponent(id)}`, { method: "DELETE" }).then((x) => x.json());
    if (r.ok) {
      setNotice(`Removed "${id}"`);
      await load();
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "snr-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "snr-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "JS Snippet Sandbox" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "snr-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "snr-primary", disabled: running, onClick: runCode, children: running ? "Running..." : "Run (VM)" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "snr-chips", children: snippets.map((s) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "snr-chip", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: () => {
        setCode(s.code);
        setTitle(s.builtin ? "" : s.title);
      }, children: s.title }),
      !s.builtin && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "snr-x", onClick: () => deleteSnippet(s.id), children: "\xD7" })
    ] }, s.id)) }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 7, value: code, onChange: (e) => setCode(e.target.value), spellCheck: false }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "snr-row", style: { marginBottom: 8 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "snr-input", value: title, onChange: (e) => setTitle(e.target.value), placeholder: "Save current script as..." }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: saveSnippet, children: "Save" })
    ] }),
    output && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: `snr-out ${output.ok ? "ok" : "bad"}`, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "snr-head", style: { marginBottom: 4 }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: output.ok ? "Result" : "Error" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("small", { children: [
          output.durationMs,
          "ms \xB7 isolated VM (no fs/process)"
        ] })
      ] }),
      (output.logs || []).map((l, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "snr-log", children: [
        "[",
        l.level,
        "] ",
        l.text
      ] }, i)),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { children: output.ok ? `=> ${output.result}` : output.error })
    ] }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "snr-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "snr-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "snr-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RunnerPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "snr-tbtn", title: "JS Snippet Sandbox", "aria-label": "JS Snippet Sandbox", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PlayIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".snr-panel { padding:12px; color:#e6edf8; font:12px/1.5 system-ui,-apple-system,sans-serif; }\n.snr-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }\n.snr-row { display:flex; align-items:center; gap:6px; }\n.snr-panel button { padding:4px 8px; border-radius:6px; border:1px solid #ffffff24; background:#192338; color:#e6edf8; cursor:pointer; font-size:11px; }\n.snr-primary { background:#2563eb33!important; border-color:#60a5fa88!important; color:#bfdbfe!important; }\n.snr-chips { display:flex; gap:5px; flex-wrap:wrap; margin-bottom:8px; }\n.snr-chip { display:inline-flex; align-items:center; }\n.snr-x { margin-left:2px; padding:2px 5px!important; color:#fca5a5!important; }\n.snr-input, .snr-panel textarea { background:#0e1524; color:#e6edf8; border:1px solid #ffffff28; border-radius:6px; padding:6px 8px; font:11px/1.5 ui-monospace,Consolas,monospace; box-sizing:border-box; }\n.snr-input { flex:1; }\n.snr-panel textarea { width:100%; resize:vertical; margin-bottom:8px; }\n.snr-out { padding:8px 10px; border-radius:8px; border:1px solid #ffffff1c; background:#0b1220; }\n.snr-out.ok { border-color:#34d39955; }\n.snr-out.bad { border-color:#f8717166; background:#241319; color:#fecaca; }\n.snr-out pre { margin:4px 0 0; white-space:pre-wrap; font:11px/1.45 ui-monospace,Consolas,monospace; }\n.snr-log { font:11px/1.4 ui-monospace,Consolas,monospace; color:#93c5fd; }\n.snr-notice { margin-top:8px; padding:6px 8px; border-radius:6px; background:#1c2940; color:#93c5fd; font-size:11px; }\n.snr-mask { position:fixed; inset:0; z-index:9998; background:#00000070; display:grid; place-items:center; padding:16px; }\n.snr-modal { width:min(640px,100%); background:#0f1624; border:1px solid #2b3a59; border-radius:12px; box-shadow:0 16px 48px #000a; }\n.snr-tbtn { width:28px; height:28px; display:inline-grid; place-items:center; border:0; border-radius:6px; background:transparent; color:inherit; cursor:pointer; }\n.snr-tbtn:hover { background:#ffffff14; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "snippet-runner: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "JS Sandbox",
      guide: [{ id: "snippet-runner", order: 27, title: () => "JS Snippet Sandbox", description: () => "Timeout-enforced Node VM scratchpad & reusable snippet library", icon: PlayIcon }]
    });
  }, "snippet-runner: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RunnerPanel, {})
  )), "snippet-runner: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "snippet-runner-modal", order: 49, inject: () => ({ store }) },
    ModalHost
  )), "snippet-runner: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "snippet-runner-trigger", order: 74, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "snippet-runner: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

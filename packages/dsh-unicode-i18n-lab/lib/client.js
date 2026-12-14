window.__ModuleLoader__.load({id:"dsh-unicode-i18n-lab",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/unicode-core.mjs
var BIDI_CONTROLS = /* @__PURE__ */ new Set([
  1564,
  8206,
  8207,
  8234,
  8235,
  8236,
  8237,
  8238,
  8294,
  8295,
  8296,
  8297
]);
var ZERO_WIDTH = /* @__PURE__ */ new Set([
  173,
  847,
  6158,
  8203,
  8204,
  8205,
  8288,
  8289,
  8290,
  8291,
  8292,
  65279
]);
var CYRILLIC_LOOKALIKES = /* @__PURE__ */ new Map([
  [1072, "a"],
  [1077, "e"],
  [1086, "o"],
  [1088, "p"],
  [1089, "c"],
  [1091, "y"],
  [1093, "x"],
  [1110, "i"],
  [1040, "A"],
  [1042, "B"],
  [1045, "E"],
  [1050, "K"],
  [1052, "M"],
  [1053, "H"],
  [1054, "O"],
  [1056, "P"],
  [1057, "C"],
  [1058, "T"],
  [1061, "X"]
]);
function utf8Len(cp) {
  if (cp <= 127) return 1;
  if (cp <= 2047) return 2;
  if (cp <= 65535) return 3;
  return 4;
}
function classifyCodePoint(cp) {
  if (BIDI_CONTROLS.has(cp)) return { category: "BiDi-Control", warning: "Trojan Source / BiDi override control" };
  if (ZERO_WIDTH.has(cp)) return { category: "Zero-Width", warning: "Invisible / zero-width character" };
  if (cp >= 917504 && cp <= 917631) return { category: "Unicode-Tag", warning: "Hidden Unicode Tag smuggling char" };
  if (cp < 32 && cp !== 9 && cp !== 10 && cp !== 13) return { category: "C0-Control", warning: "Non-printable control char" };
  if (cp >= 32 && cp <= 126) return { category: "ASCII", warning: null };
  if (cp >= 19968 && cp <= 40959) return { category: "CJK", warning: null };
  if (cp >= 126976) return { category: "Emoji/SMP", warning: null };
  return { category: "Unicode", warning: null };
}
function inspectUnicode(rawText) {
  const text = String(rawText ?? "");
  const chars = [...text];
  const hasLatin = /[A-Za-z]/.test(text);
  let utf8ByteLength = 0;
  let bidiCount = 0;
  let zeroWidthCount = 0;
  let tagCount = 0;
  let homoglyphCount = 0;
  const codepoints = [];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const cp = ch.codePointAt(0);
    const bytes = utf8Len(cp);
    utf8ByteLength += bytes;
    let { category, warning } = classifyCodePoint(cp);
    if (BIDI_CONTROLS.has(cp)) bidiCount++;
    else if (ZERO_WIDTH.has(cp)) zeroWidthCount++;
    else if (cp >= 917504 && cp <= 917631) tagCount++;
    else if (hasLatin && CYRILLIC_LOOKALIKES.has(cp)) {
      homoglyphCount++;
      category = "Homoglyph";
      warning = `Cyrillic lookalike for ASCII '${CYRILLIC_LOOKALIKES.get(cp)}'`;
    }
    const hex = `U+${cp.toString(16).toUpperCase().padStart(4, "0")}`;
    codepoints.push({
      index: i,
      char: warning ? "" : ch,
      hex,
      codePoint: cp,
      utf8Bytes: bytes,
      utf16Units: ch.length,
      category,
      warning
    });
  }
  const suspiciousCount = bidiCount + zeroWidthCount + tagCount + homoglyphCount;
  return {
    codepointCount: chars.length,
    utf16Length: text.length,
    utf8ByteLength,
    suspiciousCount,
    bidiCount,
    zeroWidthCount,
    tagCount,
    homoglyphCount,
    hasAnomalies: suspiciousCount > 0,
    codepoints
  };
}
function stripSuspiciousUnicode(rawText) {
  const out = [];
  let removed = 0;
  for (const ch of String(rawText ?? "")) {
    const cp = ch.codePointAt(0);
    if (BIDI_CONTROLS.has(cp) || ZERO_WIDTH.has(cp) || cp >= 917504 && cp <= 917631) {
      removed++;
      continue;
    }
    out.push(ch);
  }
  return { clean: out.join(""), removed };
}
function flattenI18n(obj, prefix = "", acc = {}) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return acc;
  for (const key of Object.keys(obj).sort()) {
    const full = prefix ? `${prefix}.${key}` : key;
    const val = obj[key];
    if (val && typeof val === "object" && !Array.isArray(val)) {
      flattenI18n(val, full, acc);
    } else {
      acc[full] = val;
    }
  }
  return acc;
}
function extractPlaceholders(value) {
  if (typeof value !== "string") return [];
  const found = /* @__PURE__ */ new Set();
  const patterns = [
    /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g,
    /\$\{([a-zA-Z0-9_.-]+)\}/g,
    /(?<!\{)\{([a-zA-Z0-9_.-]+)\}(?!\})/g,
    /(%(?:\d+\$)?[sdif])/g
  ];
  for (const re of patterns) {
    let m;
    while ((m = re.exec(value)) !== null) {
      found.add(m[1]);
    }
  }
  return [...found].sort();
}
function diffI18n(baseObj, targetObj) {
  const baseMap = flattenI18n(baseObj);
  const targetMap = flattenI18n(targetObj);
  const baseKeys = Object.keys(baseMap);
  const targetKeys = Object.keys(targetMap);
  const missing = [];
  const extra = [];
  const empty = [];
  const placeholderMismatches = [];
  for (const key of baseKeys) {
    if (!Object.prototype.hasOwnProperty.call(targetMap, key)) {
      missing.push(key);
      continue;
    }
    const bv = baseMap[key];
    const tv = targetMap[key];
    if (typeof bv === "string" && bv.trim() !== "" && (tv === null || tv === void 0 || typeof tv === "string" && tv.trim() === "")) {
      empty.push(key);
      continue;
    }
    if (typeof bv === "string" && typeof tv === "string") {
      const bp = extractPlaceholders(bv);
      const tp = extractPlaceholders(tv);
      if (bp.join(",") !== tp.join(",")) {
        placeholderMismatches.push({ key, base: bp, target: tp });
      }
    }
  }
  for (const key of targetKeys) {
    if (!Object.prototype.hasOwnProperty.call(baseMap, key)) {
      extra.push(key);
    }
  }
  const translated = Math.max(0, baseKeys.length - missing.length - empty.length);
  const coveragePct = baseKeys.length === 0 ? 100 : Math.round(translated / baseKeys.length * 1e3) / 10;
  const missingStub = {};
  for (const k of missing) missingStub[k] = baseMap[k];
  return {
    baseCount: baseKeys.length,
    targetCount: targetKeys.length,
    coveragePct,
    missing,
    extra,
    empty,
    placeholderMismatches,
    missingStub
  };
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-unicode-i18n-lab";
var TAB_KIND = "unicode-i18n-lab";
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
function GlobeIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "12", cy: "12", r: "9" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M3.6 9h16.8M3.6 15h16.8M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18" })
  ] });
}
function UnicodeI18nPanel({ onClose }) {
  const [tab, setTab] = (0, import_react.useState)("unicode");
  const [text, setText] = (0, import_react.useState)("Hello\u200B\u4E16\u754C \u{1F680} p\u0430ypal");
  const [baseJson, setBaseJson] = (0, import_react.useState)('{\n  "nav": { "home": "Home", "settings": "Settings" },\n  "greet": "Hello, {name}!"\n}');
  const [targetJson, setTargetJson] = (0, import_react.useState)('{\n  "nav": { "home": "\u9996\u9875", "legacy": "\u65E7\u5165\u53E3" },\n  "greet": "\u4F60\u597D\uFF0C{user}\uFF01"\n}');
  const [notice, setNotice] = (0, import_react.useState)("");
  const uni = (0, import_react.useMemo)(() => inspectUnicode(text), [text]);
  const i18n = (0, import_react.useMemo)(() => {
    try {
      return { ok: true, diff: diffI18n(JSON.parse(baseJson), JSON.parse(targetJson)) };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }, [baseJson, targetJson]);
  const handleStrip = () => {
    const { clean, removed } = stripSuspiciousUnicode(text);
    setText(clean);
    setNotice(`Stripped ${removed} hidden/BiDi/tag codepoint(s).`);
  };
  const copyMissing = async () => {
    if (!i18n.ok) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(i18n.diff.missingStub, null, 2));
      setNotice(`Copied ${i18n.diff.missing.length} missing key stub(s).`);
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "uni-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "uni-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Unicode & i18n Lab" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "uni-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: tab === "unicode" ? "uni-active" : "", onClick: () => setTab("unicode"), children: "Unicode" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: tab === "i18n" ? "uni-active" : "", onClick: () => setTab("i18n"), children: "i18n Diff" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    tab === "unicode" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 3, value: text, onChange: (e) => setText(e.target.value), spellCheck: false }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "uni-stats", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
          uni.codepointCount,
          " cp"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
          uni.utf8ByteLength,
          " UTF-8 B"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: uni.hasAnomalies ? "uni-warn" : "uni-ok", children: uni.hasAnomalies ? `${uni.suspiciousCount} anomaly(s)` : "Clean" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: handleStrip, children: "Strip Hidden" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "uni-list", children: uni.codepoints.slice(0, 120).map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: `uni-item ${c.warning ? "is-warn" : ""}`, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: c.hex }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "uni-ch", children: c.char || "\u2205" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "uni-cat", children: c.category }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "uni-bytes", children: [
          c.utf8Bytes,
          "B"
        ] }),
        c.warning && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "uni-wmsg", children: c.warning })
      ] }, c.index)) })
    ] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "uni-grid2", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 6, value: baseJson, onChange: (e) => setBaseJson(e.target.value), spellCheck: false }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 6, value: targetJson, onChange: (e) => setTargetJson(e.target.value), spellCheck: false })
      ] }),
      !i18n.ok ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "uni-err", children: [
        "JSON error: ",
        i18n.error
      ] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "uni-diff", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "uni-stats", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("strong", { children: [
            "Coverage: ",
            i18n.diff.coveragePct,
            "%"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
            "Missing: ",
            i18n.diff.missing.length
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
            "Extra: ",
            i18n.diff.extra.length
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
            "Placeholders: ",
            i18n.diff.placeholderMismatches.length
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: copyMissing, children: "Copy Missing Stub" })
        ] }),
        i18n.diff.missing.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "uni-box", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: "Missing:" }),
          " ",
          i18n.diff.missing.join(", ")
        ] }),
        i18n.diff.extra.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "uni-box", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: "Extra:" }),
          " ",
          i18n.diff.extra.join(", ")
        ] }),
        i18n.diff.empty.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "uni-box", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: "Empty:" }),
          " ",
          i18n.diff.empty.join(", ")
        ] }),
        i18n.diff.placeholderMismatches.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "uni-box is-warn", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: "Placeholder Mismatch:" }),
          " ",
          i18n.diff.placeholderMismatches.map((m) => `${m.key} (${m.base.join(",")} vs ${m.target.join(",")})`).join("; ")
        ] })
      ] })
    ] }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "uni-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "uni-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "uni-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(UnicodeI18nPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "uni-tbtn", title: "Unicode Inspector & i18n Locale Diff", "aria-label": "Unicode i18n", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(GlobeIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".uni-tbtn {\n  display: inline-flex; align-items: center; justify-content: center;\n  width: 28px; height: 28px; border: 0; border-radius: 6px;\n  background: transparent; color: inherit; cursor: pointer;\n}\n.uni-tbtn:hover { background: rgba(128,128,128,.16); }\n.uni-mask {\n  position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;\n  background: rgba(10,12,18,.56); backdrop-filter: blur(2px);\n}\n.uni-modal {\n  width: min(760px, 94vw); max-height: 86vh; overflow: auto; border-radius: 12px;\n  background: var(--bg-primary, #14171f); color: var(--text-primary, #e7eaf0);\n  border: 1px solid rgba(148,163,184,.25); padding: 14px;\n}\n.uni-panel { display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; }\n.uni-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }\n.uni-row { display: flex; align-items: center; gap: 6px; }\n.uni-panel button {\n  border: 1px solid rgba(148,163,184,.3); border-radius: 6px; padding: 3px 9px;\n  background: rgba(148,163,184,.12); color: inherit; cursor: pointer; font-size: 12px;\n}\n.uni-panel button.uni-active { background: #2563eb; border-color: #2563eb; color: #fff; }\n.uni-panel textarea {\n  width: 100%; box-sizing: border-box; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n  font-size: 12px; padding: 8px; border-radius: 6px; border: 1px solid rgba(148,163,184,.28);\n  background: rgba(15,23,42,.38); color: inherit; resize: vertical;\n}\n.uni-grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }\n.uni-stats { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; font-size: 12px; }\n.uni-ok { color: #22c55e; font-weight: 600; }\n.uni-warn { color: #f59e0b; font-weight: 600; }\n.uni-err { color: #f87171; padding: 6px 8px; border-radius: 6px; background: rgba(239,68,68,.12); }\n.uni-list { max-height: 280px; overflow: auto; display: flex; flex-direction: column; gap: 4px; }\n.uni-item {\n  display: flex; align-items: center; flex-wrap: wrap; gap: 8px; padding: 4px 8px; border-radius: 6px;\n  background: rgba(148,163,184,.08); font-size: 12px;\n}\n.uni-item.is-warn { background: rgba(245,158,11,.15); border-left: 3px solid #f59e0b; }\n.uni-ch { min-width: 20px; text-align: center; font-weight: 600; }\n.uni-cat { opacity: .8; font-size: 11px; }\n.uni-bytes { opacity: .7; font-size: 11px; }\n.uni-wmsg { color: #fbbf24; font-size: 11.5px; }\n.uni-diff { display: flex; flex-direction: column; gap: 8px; }\n.uni-box { padding: 6px 8px; border-radius: 6px; background: rgba(148,163,184,.1); word-break: break-word; }\n.uni-box.is-warn { background: rgba(245,158,11,.15); border-left: 3px solid #f59e0b; }\n.uni-notice { font-size: 11.5px; opacity: .85; color: #38bdf8; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "unicode-i18n-lab: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "Unicode / i18n",
      guide: [{ id: "unicode-i18n-lab", order: 47, title: () => "Unicode & i18n Lab", description: () => "Codepoint/Trojan-Source inspector & i18n JSON locale key comparator", icon: GlobeIcon }]
    });
  }, "unicode-i18n-lab: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(UnicodeI18nPanel, {})
  )), "unicode-i18n-lab: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "unicode-i18n-lab-modal", order: 69, inject: () => ({ store }) },
    ModalHost
  )), "unicode-i18n-lab: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "unicode-i18n-lab-trigger", order: 54, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "unicode-i18n-lab: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

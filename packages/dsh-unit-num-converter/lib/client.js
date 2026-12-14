window.__ModuleLoader__.load({id:"dsh-unit-num-converter",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/calc-core.mjs
function convertRadix(rawInput) {
  const s = String(rawInput ?? "").trim().replaceAll("_", "");
  if (!s) throw new Error("Number input is required");
  let n;
  try {
    if (/^-?0x[0-9a-f]+$/i.test(s) || /^-?0b[01]+$/i.test(s) || /^-?0o[0-7]+$/i.test(s) || /^-?\d+$/.test(s)) {
      n = BigInt(s);
    } else {
      throw new Error("Unsupported integer literal");
    }
  } catch {
    throw new Error(`Invalid integer "${rawInput}" (use decimal, 0xHEX, 0bBIN, or 0oOCT)`);
  }
  const neg = n < 0n ? "-" : "";
  const abs = n < 0n ? -n : n;
  const binRaw = abs.toString(2);
  const binGrouped = binRaw.padStart(Math.ceil(binRaw.length / 4) * 4, "0").replace(/(.{4})(?=.)/g, "$1 ");
  return {
    dec: n.toString(10),
    hex: `${neg}0x${abs.toString(16).toUpperCase()}`,
    oct: `${neg}0o${abs.toString(8)}`,
    bin: `${neg}0b${binRaw}`,
    binGrouped: `${neg}${binGrouped}`,
    bitLength: abs === 0n ? 1 : binRaw.length
  };
}
function convertBytes(value, unit = "GiB") {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) throw new Error("Value must be a non-negative number");
  const factors = {
    B: 1,
    KB: 1e3,
    MB: 1e6,
    GB: 1e9,
    TB: 1e12,
    KiB: 1024,
    MiB: 1024 ** 2,
    GiB: 1024 ** 3,
    TiB: 1024 ** 4
  };
  const f = factors[unit];
  if (!f) throw new Error(`Unknown unit "${unit}"`);
  const bytes = num * f;
  return {
    bytes: Math.round(bytes),
    KB: Number((bytes / 1e3).toFixed(3)),
    MB: Number((bytes / 1e6).toFixed(3)),
    GB: Number((bytes / 1e9).toFixed(4)),
    KiB: Number((bytes / 1024).toFixed(3)),
    MiB: Number((bytes / 1024 ** 2).toFixed(3)),
    GiB: Number((bytes / 1024 ** 3).toFixed(4)),
    TiB: Number((bytes / 1024 ** 4).toFixed(6))
  };
}
function estimateLlmVram({ paramsB = 8, quantBits = 4.5, contextK = 8, kvBytesPerElem = 2 } = {}) {
  const p = Math.max(0.1, Number(paramsB) || 8);
  const bits = Math.max(1.5, Math.min(32, Number(quantBits) || 4.5));
  const ctx = Math.max(1, Number(contextK) || 8) * 1024;
  const metaFactor = bits < 8 ? 1.06 : 1;
  const weightsGiB = p * 1e9 * (bits / 8) * metaFactor / 1024 ** 3;
  const kvPerTokBytes = 131072 * Math.sqrt(p / 8) * (kvBytesPerElem / 2);
  const kvCacheGiB = ctx * kvPerTokBytes / 1024 ** 3;
  const runtimeOverheadGiB = 0.45 + p * 0.025;
  const totalGiB = weightsGiB + kvCacheGiB + runtimeOverheadGiB;
  let fitTier = "24GB+ Workstation GPU";
  if (totalGiB <= 4) fitTier = "Laptop NPU / 8GB Unified RAM";
  else if (totalGiB <= 7.5) fitTier = "8GB GPU / 16GB Laptop iGPU";
  else if (totalGiB <= 11.5) fitTier = "12GB GPU / 24GB+ Unified RAM";
  else if (totalGiB <= 15.5) fitTier = "16GB GPU / 32GB Unified RAM";
  return {
    paramsB: p,
    quantBits: bits,
    contextTokens: ctx,
    weightsGiB: Number(weightsGiB.toFixed(2)),
    kvCacheGiB: Number(kvCacheGiB.toFixed(2)),
    runtimeOverheadGiB: Number(runtimeOverheadGiB.toFixed(2)),
    totalGiB: Number(totalGiB.toFixed(2)),
    recommendedVramGb: Math.ceil(totalGiB * 1.08),
    fitTier
  };
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-unit-num-converter";
var TAB_KIND = "unit-num-converter";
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
function CalcIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "4", y: "2", width: "16", height: "20", rx: "2" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "8", y1: "6", x2: "16", y2: "6" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "8", y1: "12", x2: "10", y2: "12" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "14", y1: "12", x2: "16", y2: "12" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "8", y1: "16", x2: "10", y2: "16" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "14", y1: "16", x2: "16", y2: "16" })
  ] });
}
function UnitPanel({ onClose }) {
  const [tab, setTab] = (0, import_react.useState)("vram");
  const [radixIn, setRadixIn] = (0, import_react.useState)("0xDEADBEEF");
  const [byteVal, setByteVal] = (0, import_react.useState)("16");
  const [byteUnit, setByteUnit] = (0, import_react.useState)("GiB");
  const [paramsB, setParamsB] = (0, import_react.useState)("8");
  const [bits, setBits] = (0, import_react.useState)("4.5");
  const [ctxK, setCtxK] = (0, import_react.useState)("8");
  const radixRes = (0, import_react.useMemo)(() => {
    try {
      return { ok: true, ...convertRadix(radixIn) };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }, [radixIn]);
  const byteRes = (0, import_react.useMemo)(() => {
    try {
      return { ok: true, ...convertBytes(byteVal, byteUnit) };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }, [byteVal, byteUnit]);
  const vramRes = (0, import_react.useMemo)(() => estimateLlmVram({
    paramsB: Number(paramsB),
    quantBits: Number(bits),
    contextK: Number(ctxK)
  }), [paramsB, bits, ctxK]);
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "unc-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "unc-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Dev Calc & VRAM Lab" }),
      onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "unc-tabs", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", "aria-pressed": tab === "vram", onClick: () => setTab("vram"), children: "LLM VRAM" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", "aria-pressed": tab === "radix", onClick: () => setTab("radix"), children: "HEX / BIN" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", "aria-pressed": tab === "bytes", onClick: () => setTab("bytes"), children: "Bytes" })
    ] }),
    tab === "vram" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "unc-card", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "unc-grid3", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", { children: "Params (B)" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "unc-input", value: paramsB, onChange: (e) => setParamsB(e.target.value) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", { children: "Quant Bits" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", { value: bits, onChange: (e) => setBits(e.target.value), children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "4", children: "INT4 (4b)" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "4.5", children: "Q4_K_M (4.5b)" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "6.5", children: "Q6_K (6.5b)" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "8", children: "INT8 / Q8 (8b)" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "16", children: "FP16 / BF16" })
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", { children: "Ctx (K)" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "unc-input", value: ctxK, onChange: (e) => setCtxK(e.target.value) })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "unc-big", children: [
        "~",
        vramRes.totalGiB,
        " GiB ",
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("small", { children: [
          "(Rec \u2265 ",
          vramRes.recommendedVramGb,
          " GB)"
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "unc-kv", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
          "Weights: ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("b", { children: [
            vramRes.weightsGiB,
            " GiB"
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
          "KV Cache (",
          vramRes.contextTokens,
          "): ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("b", { children: [
            vramRes.kvCacheGiB,
            " GiB"
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
          "Runtime Buffer: ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("b", { children: [
            vramRes.runtimeOverheadGiB,
            " GiB"
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
          "Fit Tier: ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: vramRes.fitTier })
        ] })
      ] })
    ] }),
    tab === "radix" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "unc-card", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "unc-input", style: { width: "100%", marginBottom: 8 }, value: radixIn, onChange: (e) => setRadixIn(e.target.value), placeholder: "255, 0xFF, 0b1010, or 0o777" }),
      radixRes.ok ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "unc-kv", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
          "DEC: ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: radixRes.dec })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
          "HEX: ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: radixRes.hex })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
          "OCT: ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: radixRes.oct })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
          "BIN (",
          radixRes.bitLength,
          "b): ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: radixRes.binGrouped })
        ] })
      ] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "unc-err", children: radixRes.error })
    ] }),
    tab === "bytes" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "unc-card", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "unc-row", style: { marginBottom: 8 }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "unc-input", value: byteVal, onChange: (e) => setByteVal(e.target.value) }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", { value: byteUnit, onChange: (e) => setByteUnit(e.target.value), children: ["B", "KB", "MB", "GB", "TB", "KiB", "MiB", "GiB", "TiB"].map((u) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: u, children: u }, u)) })
      ] }),
      byteRes.ok ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "unc-kv", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
          "Bytes: ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: byteRes.bytes.toLocaleString() })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
          "SI (1000): ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("code", { children: [
            byteRes.MB,
            " MB \xB7 ",
            byteRes.GB,
            " GB"
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
          "IEC (1024): ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("code", { children: [
            byteRes.MiB,
            " MiB \xB7 ",
            byteRes.GiB,
            " GiB \xB7 ",
            byteRes.TiB,
            " TiB"
          ] })
        ] })
      ] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "unc-err", children: byteRes.error })
    ] })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "unc-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "unc-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(UnitPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "unc-tbtn", title: "Dev Calc & LLM VRAM Estimator", "aria-label": "Dev Calc", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CalcIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = '.unc-panel { padding:12px; color:#e6edf8; font:12px/1.5 system-ui,-apple-system,sans-serif; }\n.unc-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }\n.unc-row { display:flex; align-items:center; gap:6px; }\n.unc-tabs { display:flex; gap:6px; margin-bottom:8px; }\n.unc-panel button { padding:4px 8px; border-radius:6px; border:1px solid #ffffff24; background:#192338; color:#e6edf8; cursor:pointer; font-size:11px; }\n.unc-tabs button[aria-pressed="true"] { background:#2563eb33!important; border-color:#60a5fa88!important; color:#bfdbfe!important; }\n.unc-card { padding:10px; border-radius:8px; border:1px solid #ffffff1a; background:#11192a; }\n.unc-grid3 { display:grid; grid-template-columns:1fr 1fr 1fr; gap:6px; margin-bottom:10px; }\n.unc-grid3 label { display:flex; flex-direction:column; gap:3px; }\n.unc-grid3 small { color:#93a6c8; font-size:10px; }\n.unc-input, .unc-panel select { background:#0e1524; color:#e6edf8; border:1px solid #ffffff28; border-radius:6px; padding:5px 7px; font:11px ui-monospace,Consolas,monospace; box-sizing:border-box; width:100%; }\n.unc-big { font-size:20px; font-weight:700; color:#93c5fd; margin-bottom:8px; }\n.unc-big small { font-size:11px; font-weight:400; color:#86efac; }\n.unc-kv { display:flex; flex-direction:column; gap:5px; font-size:11px; color:#cbd5e1; }\n.unc-kv code { color:#93c5fd; word-break:break-all; }\n.unc-err { color:#fecaca; }\n.unc-mask { position:fixed; inset:0; z-index:9998; background:#00000070; display:grid; place-items:center; padding:16px; }\n.unc-modal { width:min(520px,100%); background:#0f1624; border:1px solid #2b3a59; border-radius:12px; box-shadow:0 16px 48px #000a; }\n.unc-tbtn { width:28px; height:28px; display:inline-grid; place-items:center; border:0; border-radius:6px; background:transparent; color:inherit; cursor:pointer; }\n.unc-tbtn:hover { background:#ffffff14; }\n';
    document.head.appendChild(style);
    return () => style.remove();
  }, "unit-num-converter: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "Dev Calc",
      guide: [{ id: "unit-num-converter", order: 38, title: () => "Dev Calc & VRAM Lab", description: () => "BigInt HEX/BIN converter, SI/IEC bytes & local LLM VRAM estimator", icon: CalcIcon }]
    });
  }, "unit-num-converter: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(UnitPanel, {})
  )), "unit-num-converter: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "unit-num-converter-modal", order: 60, inject: () => ({ store }) },
    ModalHost
  )), "unit-num-converter: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "unit-num-converter-trigger", order: 63, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "unit-num-converter: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

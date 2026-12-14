window.__ModuleLoader__.load({id:"dsh-color-design-studio",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/color-core.mjs
function parseHex(raw) {
  let s = String(raw || "").trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(s)) {
    s = s.split("").map((c) => c + c).join("");
  }
  if (!/^[0-9a-f]{6}$/i.test(s)) {
    throw new Error(`Invalid HEX color: "${raw}"`);
  }
  const n = parseInt(s, 16);
  return {
    hex: `#${s.toLowerCase()}`,
    r: n >> 16 & 255,
    g: n >> 8 & 255,
    b: n & 255
  };
}
function rgbToHex(r, g, b) {
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return "#" + [clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, "0")).join("");
}
function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  const l = (max + min) / 2;
  let s = 0;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === rn) h = (gn - bn) / d % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return {
    h: Math.round(h),
    s: Math.round(s * 100),
    l: Math.round(l * 100)
  };
}
function hslToHex(h, s, l) {
  const hn = (Number(h) % 360 + 360) % 360;
  const sn = Math.max(0, Math.min(100, Number(s))) / 100;
  const ln = Math.max(0, Math.min(100, Number(l))) / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(hn / 60 % 2 - 1));
  const m = ln - c / 2;
  let r1 = 0, g1 = 0, b1 = 0;
  if (hn < 60) [r1, g1, b1] = [c, x, 0];
  else if (hn < 120) [r1, g1, b1] = [x, c, 0];
  else if (hn < 180) [r1, g1, b1] = [0, c, x];
  else if (hn < 240) [r1, g1, b1] = [0, x, c];
  else if (hn < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];
  return rgbToHex((r1 + m) * 255, (g1 + m) * 255, (b1 + m) * 255);
}
function relativeLuminance({ r, g, b }) {
  const lin = (c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
function checkContrast(fgHex, bgHex) {
  const fg = parseHex(fgHex);
  const bg = parseHex(bgHex);
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const ratio = Number(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2));
  return {
    fg: fg.hex,
    bg: bg.hex,
    ratio,
    aaNormal: ratio >= 4.5,
    aaLarge: ratio >= 3,
    aaaNormal: ratio >= 7,
    aaaLarge: ratio >= 4.5
  };
}
function generateTonalScale(baseHex, tokenPrefix = "brand") {
  const rgb = parseHex(baseHex);
  const { h, s } = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const stops = [
    [50, 96],
    [100, 91],
    [200, 82],
    [300, 71],
    [400, 60],
    [500, 50],
    [600, 42],
    [700, 34],
    [800, 26],
    [900, 18],
    [950, 11]
  ];
  const scale = stops.map(([step, light]) => ({
    step,
    hex: hslToHex(h, Math.min(100, s), light)
  }));
  const cssVars = `:root {
${scale.map((x) => `  --${tokenPrefix}-${x.step}: ${x.hex};`).join("\n")}
}`;
  const harmonies = {
    complementary: hslToHex(h + 180, s, 50),
    analogousA: hslToHex(h - 30, s, 50),
    analogousB: hslToHex(h + 30, s, 50),
    triadicA: hslToHex(h + 120, s, 50),
    triadicB: hslToHex(h + 240, s, 50)
  };
  return { base: rgb.hex, hsl: rgbToHsl(rgb.r, rgb.g, rgb.b), rgb, scale, harmonies, cssVars };
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-color-design-studio";
var TAB_KIND = "color-design-studio";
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
function PaletteIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "13.5", cy: "6.5", r: "0.5", fill: "currentColor" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "17.5", cy: "10.5", r: "0.5", fill: "currentColor" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "8.5", cy: "7.5", r: "0.5", fill: "currentColor" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "6.5", cy: "12.5", r: "0.5", fill: "currentColor" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.7-.7 1.7-1.6 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16c3.3 0 6-2.7 6-6 0-4.9-4.5-8.6-10-8.6z" })
  ] });
}
function ColorPanel({ onClose }) {
  const [fg, setFg] = (0, import_react.useState)("#e6edf8");
  const [bg, setBg] = (0, import_react.useState)("#0f172a");
  const [brand, setBrand] = (0, import_react.useState)("#3b82f6");
  const [prefix, setPrefix] = (0, import_react.useState)("brand");
  const [notice, setNotice] = (0, import_react.useState)("");
  const contrast = (0, import_react.useMemo)(() => {
    try {
      return { ok: true, ...checkContrast(fg, bg) };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }, [fg, bg]);
  const palette = (0, import_react.useMemo)(() => {
    try {
      return { ok: true, ...generateTonalScale(brand, prefix || "brand") };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }, [brand, prefix]);
  const copy = async (txt, msg) => {
    try {
      await navigator.clipboard.writeText(txt);
      setNotice(msg);
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "cds-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "cds-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Color & WCAG Studio" }),
      onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "cds-card", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", { children: "WCAG 2.1 CONTRAST CHECKER" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "cds-row", style: { marginTop: 6 }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "color", value: contrast.ok ? contrast.fg : "#ffffff", onChange: (e) => setFg(e.target.value) }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "cds-input", value: fg, onChange: (e) => setFg(e.target.value) }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "color", value: contrast.ok ? contrast.bg : "#000000", onChange: (e) => setBg(e.target.value) }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "cds-input", value: bg, onChange: (e) => setBg(e.target.value) })
      ] }),
      contrast.ok ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "cds-sample", style: { color: contrast.fg, background: contrast.bg }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Sample Heading Aa" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
            "Ratio ",
            contrast.ratio,
            ":1"
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "cds-badges", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: contrast.aaNormal ? "ok" : "bad", children: [
            "AA Normal ",
            contrast.aaNormal ? "PASS" : "FAIL"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: contrast.aaLarge ? "ok" : "bad", children: [
            "AA Large ",
            contrast.aaLarge ? "PASS" : "FAIL"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: contrast.aaaNormal ? "ok" : "bad", children: [
            "AAA ",
            contrast.aaaNormal ? "PASS" : "FAIL"
          ] })
        ] })
      ] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "cds-err", children: contrast.error })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "cds-card", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "cds-head", style: { marginBottom: 6 }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", { children: "11-STEP TONAL PALETTE" }),
        palette.ok && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "cds-primary", onClick: () => copy(palette.cssVars, "Copied CSS Variables."), children: "Copy CSS" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "cds-row", style: { marginBottom: 8 }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "color", value: palette.ok ? palette.base : "#3b82f6", onChange: (e) => setBrand(e.target.value) }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "cds-input", value: brand, onChange: (e) => setBrand(e.target.value) }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "cds-input", value: prefix, onChange: (e) => setPrefix(e.target.value), placeholder: "prefix" })
      ] }),
      palette.ok && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "cds-swatches", children: palette.scale.map((s) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
        "button",
        {
          type: "button",
          className: "cds-swatch",
          style: { background: s.hex, color: s.step <= 400 ? "#0f172a" : "#f8fafc" },
          onClick: () => copy(s.hex, `Copied ${s.hex}`),
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: s.step }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", { children: s.hex })
          ]
        },
        s.step
      )) })
    ] }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "cds-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "cds-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "cds-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ColorPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "cds-tbtn", title: "Color & WCAG Contrast Studio", "aria-label": "Color Studio", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PaletteIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".cds-panel { padding:12px; color:#e6edf8; font:12px/1.5 system-ui,-apple-system,sans-serif; display:flex; flex-direction:column; gap:10px; }\n.cds-head { display:flex; align-items:center; justify-content:space-between; gap:8px; }\n.cds-row { display:flex; align-items:center; gap:6px; }\n.cds-card { padding:9px; border-radius:8px; border:1px solid #ffffff1a; background:#11192a; }\n.cds-card small { color:#93a6c8; font-size:10px; }\n.cds-input { flex:1; min-width:0; background:#0e1524; color:#e6edf8; border:1px solid #ffffff28; border-radius:6px; padding:4px 7px; font:11px ui-monospace,Consolas,monospace; }\n.cds-panel button { padding:4px 8px; border-radius:6px; border:1px solid #ffffff24; background:#192338; color:#e6edf8; cursor:pointer; font-size:11px; }\n.cds-primary { background:#2563eb33!important; border-color:#60a5fa88!important; color:#bfdbfe!important; }\n.cds-sample { margin:8px 0; padding:10px; border-radius:8px; display:flex; justify-content:space-between; align-items:center; border:1px solid #ffffff20; }\n.cds-badges { display:flex; gap:6px; flex-wrap:wrap; font-size:10px; }\n.cds-badges .ok { padding:2px 6px; border-radius:4px; background:#122b22; color:#86efac; }\n.cds-badges .bad { padding:2px 6px; border-radius:4px; background:#35161e; color:#fecaca; }\n.cds-swatches { display:grid; grid-template-columns:repeat(auto-fill,minmax(76px,1fr)); gap:5px; }\n.cds-swatch { display:flex; flex-direction:column; align-items:flex-start; padding:6px!important; border:0!important; border-radius:6px!important; }\n.cds-err { color:#fecaca; margin-top:6px; }\n.cds-notice { padding:6px 8px; border-radius:6px; background:#1c2940; color:#93c5fd; font-size:11px; }\n.cds-mask { position:fixed; inset:0; z-index:9998; background:#00000070; display:grid; place-items:center; padding:16px; }\n.cds-modal { width:min(560px,100%); background:#0f1624; border:1px solid #2b3a59; border-radius:12px; box-shadow:0 16px 48px #000a; }\n.cds-tbtn { width:28px; height:28px; display:inline-grid; place-items:center; border:0; border-radius:6px; background:transparent; color:inherit; cursor:pointer; }\n.cds-tbtn:hover { background:#ffffff14; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "color-design-studio: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "Colors",
      guide: [{ id: "color-design-studio", order: 32, title: () => "Color & WCAG Studio", description: () => "WCAG 2.1 AA/AAA contrast checker & 11-step CSS palette generator", icon: PaletteIcon }]
    });
  }, "color-design-studio: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ColorPanel, {})
  )), "color-design-studio: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "color-design-studio-modal", order: 54, inject: () => ({ store }) },
    ModalHost
  )), "color-design-studio: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "color-design-studio-trigger", order: 69, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "color-design-studio: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

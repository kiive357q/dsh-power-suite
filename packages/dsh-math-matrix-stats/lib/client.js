window.__ModuleLoader__.load({id:"dsh-math-matrix-stats",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/math-core.mjs
var CONSTANTS = {
  pi: Math.PI,
  e: Math.E,
  tau: Math.PI * 2,
  phi: (1 + Math.sqrt(5)) / 2
};
var FUNCTIONS = {
  sin: (x) => Math.sin(x),
  cos: (x) => Math.cos(x),
  tan: (x) => Math.tan(x),
  asin: (x) => Math.asin(x),
  acos: (x) => Math.acos(x),
  atan: (x) => Math.atan(x),
  sqrt: (x) => Math.sqrt(x),
  cbrt: (x) => Math.cbrt(x),
  abs: (x) => Math.abs(x),
  ln: (x) => Math.log(x),
  log: (x) => Math.log10(x),
  log10: (x) => Math.log10(x),
  log2: (x) => Math.log2(x),
  exp: (x) => Math.exp(x),
  floor: (x) => Math.floor(x),
  ceil: (x) => Math.ceil(x),
  round: (x) => Math.round(x),
  min: (...xs) => Math.min(...xs),
  max: (...xs) => Math.max(...xs),
  pow: (a, b) => Math.pow(a, b)
};
function tokenize(expr) {
  const tokens = [];
  const s = String(expr ?? "");
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/\d/.test(ch) || ch === "." && /\d/.test(s[i + 1] || "")) {
      const m = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(s.slice(i));
      tokens.push({ type: "num", value: Number(m[0]) });
      i += m[0].length;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(s.slice(i));
      tokens.push({ type: "id", value: m[0].toLowerCase() });
      i += m[0].length;
      continue;
    }
    if ("+-*/%^(),".includes(ch)) {
      tokens.push({ type: "op", value: ch });
      i++;
      continue;
    }
    throw new Error(`Unexpected character "${ch}" at position ${i}`);
  }
  return tokens;
}
function evalMathExpr(expr) {
  const tokens = tokenize(expr);
  if (!tokens.length) throw new Error("Empty expression");
  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];
  function parseAddSub() {
    let left = parseMulDiv();
    while (peek()?.type === "op" && (peek().value === "+" || peek().value === "-")) {
      const op = consume().value;
      const right = parseMulDiv();
      left = op === "+" ? left + right : left - right;
    }
    return left;
  }
  function parseMulDiv() {
    let left = parsePower();
    while (peek()?.type === "op" && (peek().value === "*" || peek().value === "/" || peek().value === "%")) {
      const op = consume().value;
      const right = parsePower();
      if (op === "*") left *= right;
      else if (op === "/") {
        if (right === 0) throw new Error("Division by zero");
        left /= right;
      } else {
        left %= right;
      }
    }
    return left;
  }
  function parsePower() {
    let base = parseUnary();
    if (peek()?.type === "op" && peek().value === "^") {
      consume();
      const exp = parsePower();
      base = Math.pow(base, exp);
    }
    return base;
  }
  function parseUnary() {
    if (peek()?.type === "op" && peek().value === "+") {
      consume();
      return parseUnary();
    }
    if (peek()?.type === "op" && peek().value === "-") {
      consume();
      return -parseUnary();
    }
    return parsePrimary();
  }
  function parsePrimary() {
    const tok = peek();
    if (!tok) throw new Error("Unexpected end of expression");
    if (tok.type === "num") {
      consume();
      return tok.value;
    }
    if (tok.type === "id") {
      consume();
      if (peek()?.type === "op" && peek().value === "(") {
        const fn = FUNCTIONS[tok.value];
        if (!fn) throw new Error(`Unknown function "${tok.value}"`);
        consume();
        const args = [];
        if (!(peek()?.type === "op" && peek().value === ")")) {
          args.push(parseAddSub());
          while (peek()?.type === "op" && peek().value === ",") {
            consume();
            args.push(parseAddSub());
          }
        }
        if (peek()?.type !== "op" || peek().value !== ")") throw new Error(`Missing ")" for ${tok.value}()`);
        consume();
        return fn(...args);
      }
      if (Object.prototype.hasOwnProperty.call(CONSTANTS, tok.value)) return CONSTANTS[tok.value];
      throw new Error(`Unknown identifier "${tok.value}"`);
    }
    if (tok.type === "op" && tok.value === "(") {
      consume();
      const val = parseAddSub();
      if (peek()?.type !== "op" || peek().value !== ")") throw new Error("Mismatched parentheses");
      consume();
      return val;
    }
    throw new Error(`Unexpected token "${tok.value}"`);
  }
  const value = parseAddSub();
  if (pos < tokens.length) throw new Error(`Unexpected trailing token "${tokens[pos].value}"`);
  if (!Number.isFinite(value)) throw new Error("Result is not finite");
  return value;
}
function percentile(sorted, p) {
  if (!sorted.length) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = p / 100 * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}
var r6 = (n) => Math.round(n * 1e6) / 1e6;
function parseNumberList(raw) {
  return String(raw ?? "").split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean).map(Number).filter((n) => Number.isFinite(n));
}
function computeStats(input) {
  const nums = Array.isArray(input) ? input.filter(Number.isFinite) : parseNumberList(input);
  if (!nums.length) throw new Error("Provide at least one finite number");
  const sorted = [...nums].sort((a, b) => a - b);
  const n = sorted.length;
  const sum = sorted.reduce((a, b) => a + b, 0);
  const mean = sum / n;
  const sq = sorted.reduce((a, x) => a + (x - mean) ** 2, 0);
  const variancePop = sq / n;
  const varianceSample = n > 1 ? sq / (n - 1) : 0;
  const q1 = percentile(sorted, 25);
  const median = percentile(sorted, 50);
  const q3 = percentile(sorted, 75);
  return {
    count: n,
    sum: r6(sum),
    mean: r6(mean),
    median: r6(median),
    min: sorted[0],
    max: sorted[n - 1],
    range: r6(sorted[n - 1] - sorted[0]),
    variancePop: r6(variancePop),
    varianceSample: r6(varianceSample),
    stdDevPop: r6(Math.sqrt(variancePop)),
    stdDevSample: r6(Math.sqrt(varianceSample)),
    q1: r6(q1),
    q3: r6(q3),
    iqr: r6(q3 - q1),
    p90: r6(percentile(sorted, 90)),
    p95: r6(percentile(sorted, 95)),
    p99: r6(percentile(sorted, 99))
  };
}
function analyzeMatrix(rawText) {
  const rows = String(rawText ?? "").split(/\r?\n|;/).map((ln) => ln.trim()).filter(Boolean).map((ln) => ln.split(/[\s,]+/).filter(Boolean).map(Number));
  if (!rows.length || rows.some((r) => !r.length || r.some((v) => !Number.isFinite(v)))) {
    throw new Error("Matrix must contain valid numeric rows");
  }
  const cols = rows[0].length;
  if (rows.some((r) => r.length !== cols)) throw new Error("Matrix rows must have equal column count");
  const transpose = Array.from({ length: cols }, (_, c) => rows.map((r) => r[c]));
  const isSquare = rows.length === cols;
  let trace = null;
  let determinant = null;
  if (isSquare) {
    trace = r6(rows.reduce((acc, r, i) => acc + r[i], 0));
    const n = rows.length;
    const mat = rows.map((r) => [...r]);
    let det = 1;
    let sign = 1;
    for (let i = 0; i < n; i++) {
      let pivot = i;
      for (let r = i + 1; r < n; r++) {
        if (Math.abs(mat[r][i]) > Math.abs(mat[pivot][i])) pivot = r;
      }
      if (Math.abs(mat[pivot][i]) < 1e-12) {
        det = 0;
        break;
      }
      if (pivot !== i) {
        [mat[i], mat[pivot]] = [mat[pivot], mat[i]];
        sign *= -1;
      }
      det *= mat[i][i];
      for (let r = i + 1; r < n; r++) {
        const factor = mat[r][i] / mat[i][i];
        for (let c = i + 1; c < n; c++) mat[r][c] -= factor * mat[i][c];
      }
    }
    determinant = r6(det * sign);
  }
  return { shape: `${rows.length}x${cols}`, isSquare, trace, determinant, transpose };
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-math-matrix-stats";
var TAB_KIND = "math-matrix-stats";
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
function SigmaIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polyline", { points: "18 5 6 5 13 12 6 19 18 19" }) });
}
function MathStatsPanel({ onClose }) {
  const [tab, setTab] = (0, import_react.useState)("calc");
  const [expr, setExpr] = (0, import_react.useState)("log2(4096) * sqrt(144) + sin(pi / 2)");
  const [samples, setSamples] = (0, import_react.useState)("12.4, 15.1, 14.8, 19.2, 22.0, 28.5, 41.3, 98.7");
  const [matText, setMatText] = (0, import_react.useState)("2 1 0\n1 3 1\n0 1 2");
  const calcRes = (0, import_react.useMemo)(() => {
    try {
      return { ok: true, value: evalMathExpr(expr) };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }, [expr]);
  const statsRes = (0, import_react.useMemo)(() => {
    try {
      return { ok: true, data: computeStats(samples) };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }, [samples]);
  const matRes = (0, import_react.useMemo)(() => {
    try {
      return { ok: true, data: analyzeMatrix(matText) };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }, [matText]);
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mth-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mth-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Math, Stats & Matrix" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mth-row", children: [
        ["calc", "stats", "matrix"].map((t) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: tab === t ? "mth-primary" : "", onClick: () => setTab(t), children: t.toUpperCase() }, t)),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    tab === "calc" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "text", value: expr, onChange: (e) => setExpr(e.target.value), placeholder: "e.g. (2^16 - 1) / 3", spellCheck: false }),
      calcRes.ok ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mth-result", children: [
        "= ",
        calcRes.value
      ] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "mth-err", children: calcRes.error }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "mth-hint", children: "Functions: sin, cos, tan, sqrt, cbrt, abs, ln, log10, log2, exp, pow, min, max \xB7 Constants: pi, e, tau, phi" })
    ] }),
    tab === "stats" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 4, value: samples, onChange: (e) => setSamples(e.target.value), spellCheck: false }),
      statsRes.ok ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "mth-grid", children: Object.entries(statsRes.data).map(([k, v]) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mth-card", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: k }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: v })
      ] }, k)) }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "mth-err", children: statsRes.error })
    ] }),
    tab === "matrix" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 4, value: matText, onChange: (e) => setMatText(e.target.value), spellCheck: false }),
      matRes.ok ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mth-meta", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
            "Shape: ",
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: matRes.data.shape })
          ] }),
          matRes.data.isSquare && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
            "Trace: ",
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: matRes.data.trace })
          ] }),
          matRes.data.isSquare && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
            "Det: ",
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: matRes.data.determinant })
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("pre", { className: "mth-pre", children: [
          "Transpose:",
          "\n",
          matRes.data.transpose.map((r) => r.join("	")).join("\n")
        ] })
      ] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "mth-err", children: matRes.error })
    ] })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "mth-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "mth-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MathStatsPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "mth-tbtn", title: "Safe Scientific Calculator, Descriptive Stats & Matrix Workbench", "aria-label": "Math Stats", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SigmaIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".mth-tbtn {\n  display: inline-flex; align-items: center; justify-content: center;\n  width: 28px; height: 28px; border: 0; border-radius: 6px;\n  background: transparent; color: inherit; cursor: pointer;\n}\n.mth-tbtn:hover { background: rgba(128,128,128,.16); }\n.mth-mask {\n  position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;\n  background: rgba(10,12,18,.56); backdrop-filter: blur(2px);\n}\n.mth-modal {\n  width: min(700px, 94vw); max-height: 86vh; overflow: auto; border-radius: 12px;\n  background: var(--bg-primary, #14171f); color: var(--text-primary, #e7eaf0);\n  border: 1px solid rgba(148,163,184,.25); padding: 14px;\n}\n.mth-panel { display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; }\n.mth-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }\n.mth-row { display: flex; align-items: center; gap: 6px; }\n.mth-panel input, .mth-panel textarea {\n  width: 100%; box-sizing: border-box; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n  font-size: 12px; padding: 8px; border-radius: 6px; border: 1px solid rgba(148,163,184,.28);\n  background: rgba(15,23,42,.38); color: inherit;\n}\n.mth-panel button {\n  border: 1px solid rgba(148,163,184,.3); border-radius: 6px; padding: 3px 9px;\n  background: rgba(148,163,184,.12); color: inherit; cursor: pointer; font-size: 12px;\n}\n.mth-panel button.mth-primary { background: #2563eb; border-color: #2563eb; color: #fff; }\n.mth-result {\n  padding: 10px 12px; border-radius: 8px; background: rgba(34,197,94,.14); color: #86efac;\n  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 16px; font-weight: 700;\n}\n.mth-err { color: #f87171; padding: 6px 8px; border-radius: 6px; background: rgba(239,68,68,.14); }\n.mth-hint { font-size: 11px; opacity: .72; }\n.mth-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 6px; }\n.mth-card {\n  display: flex; flex-direction: column; gap: 2px; padding: 6px 8px; border-radius: 6px;\n  background: rgba(148,163,184,.1); font-size: 11.5px;\n}\n.mth-card span { opacity: .72; }\n.mth-meta { display: flex; gap: 12px; font-size: 12px; }\n.mth-pre {\n  margin: 0; padding: 8px 10px; border-radius: 8px;\n  background: rgba(15,23,42,.5); border: 1px solid rgba(148,163,184,.2);\n  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px;\n}\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "math-matrix-stats: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "Math & Stats",
      guide: [{ id: "math-matrix-stats", order: 59, title: () => "Math, Stats & Matrix", description: () => "Zero-eval scientific calculator, descriptive stats (IQR/P95/P99) & matrix analyzer", icon: SigmaIcon }]
    });
  }, "math-matrix-stats: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MathStatsPanel, {})
  )), "math-matrix-stats: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "math-matrix-stats-modal", order: 81, inject: () => ({ store }) },
    ModalHost
  )), "math-matrix-stats: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "math-matrix-stats-trigger", order: 42, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "math-matrix-stats: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

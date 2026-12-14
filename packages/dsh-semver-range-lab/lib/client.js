window.__ModuleLoader__.load({id:"dsh-semver-range-lab",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/semver-core.mjs
var SEMVER_RE = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;
function parseSemver(input) {
  const s = String(input ?? "").trim();
  const m = SEMVER_RE.exec(s);
  if (!m) return null;
  const prerelease = m[4] ? m[4].split(".").map((id) => /^\d+$/.test(id) ? Number(id) : id) : [];
  return {
    raw: s,
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    prerelease,
    build: m[5] ? m[5].split(".") : [],
    version: `${Number(m[1])}.${Number(m[2])}.${Number(m[3])}${m[4] ? `-${m[4]}` : ""}`
  };
}
function compareSemver(aIn, bIn) {
  const a = typeof aIn === "string" ? parseSemver(aIn) : aIn;
  const b = typeof bIn === "string" ? parseSemver(bIn) : bIn;
  if (!a || !b) throw new Error("Invalid SemVer version in comparison");
  if (a.major !== b.major) return a.major > b.major ? 1 : -1;
  if (a.minor !== b.minor) return a.minor > b.minor ? 1 : -1;
  if (a.patch !== b.patch) return a.patch > b.patch ? 1 : -1;
  const ap = a.prerelease;
  const bp = b.prerelease;
  if (!ap.length && !bp.length) return 0;
  if (!ap.length) return 1;
  if (!bp.length) return -1;
  const len = Math.max(ap.length, bp.length);
  for (let i = 0; i < len; i++) {
    if (i >= ap.length) return -1;
    if (i >= bp.length) return 1;
    const ai = ap[i];
    const bi = bp[i];
    if (ai === bi) continue;
    const aNum = typeof ai === "number";
    const bNum = typeof bi === "number";
    if (aNum && bNum) return ai > bi ? 1 : -1;
    if (aNum) return -1;
    if (bNum) return 1;
    return ai > bi ? 1 : -1;
  }
  return 0;
}
function parsePartial(str) {
  const clean = str.trim().replace(/^v/, "");
  const [mainPart, preBuild] = clean.split("-", 2);
  const pre = preBuild ? preBuild.split("+", 1)[0] : "";
  const segs = mainPart.split(".");
  const isWild = (x) => !x || x === "*" || x === "x" || x === "X";
  const major = isWild(segs[0]) ? null : Number(segs[0]);
  const minor = isWild(segs[1]) ? null : Number(segs[1]);
  const patch = isWild(segs[2]) ? null : Number(segs[2]);
  if ([major, minor, patch].some((n) => n !== null && (Number.isNaN(n) || n < 0))) return null;
  return { major, minor, patch, pre };
}
function expandToken(tok) {
  if (!tok || tok === "*" || tok === "x" || tok === "X") return [{ op: ">=", ver: parseSemver("0.0.0") }];
  const caret = /^\^(.+)$/.exec(tok);
  if (caret) {
    const p2 = parsePartial(caret[1]);
    if (!p2 || p2.major === null) return null;
    const low = parseSemver(`${p2.major}.${p2.minor ?? 0}.${p2.patch ?? 0}${p2.pre ? `-${p2.pre}` : ""}`);
    let high;
    if (p2.major > 0) high = parseSemver(`${p2.major + 1}.0.0-0`);
    else if ((p2.minor ?? 0) > 0) high = parseSemver(`0.${(p2.minor ?? 0) + 1}.0-0`);
    else if (p2.minor === null) high = parseSemver("1.0.0-0");
    else if (p2.patch === null) high = parseSemver("0.1.0-0");
    else high = parseSemver(`0.0.${p2.patch + 1}-0`);
    return [{ op: ">=", ver: low }, { op: "<", ver: high }];
  }
  const tilde = /^~(.+)$/.exec(tok);
  if (tilde) {
    const p2 = parsePartial(tilde[1]);
    if (!p2 || p2.major === null) return null;
    const low = parseSemver(`${p2.major}.${p2.minor ?? 0}.${p2.patch ?? 0}${p2.pre ? `-${p2.pre}` : ""}`);
    const high = p2.minor === null ? parseSemver(`${p2.major + 1}.0.0-0`) : parseSemver(`${p2.major}.${p2.minor + 1}.0-0`);
    return [{ op: ">=", ver: low }, { op: "<", ver: high }];
  }
  const cmp = /^(>=|<=|>|<|=)?(.+)$/.exec(tok);
  if (!cmp) return null;
  const op = cmp[1] || "=";
  const p = parsePartial(cmp[2]);
  if (!p) return null;
  if (op === "=" && (p.major === null || p.minor === null || p.patch === null)) {
    if (p.major === null) return [{ op: ">=", ver: parseSemver("0.0.0") }];
    if (p.minor === null) {
      return [
        { op: ">=", ver: parseSemver(`${p.major}.0.0`) },
        { op: "<", ver: parseSemver(`${p.major + 1}.0.0-0`) }
      ];
    }
    return [
      { op: ">=", ver: parseSemver(`${p.major}.${p.minor}.0`) },
      { op: "<", ver: parseSemver(`${p.major}.${p.minor + 1}.0-0`) }
    ];
  }
  const ver = parseSemver(`${p.major ?? 0}.${p.minor ?? 0}.${p.patch ?? 0}${p.pre ? `-${p.pre}` : ""}`);
  return ver ? [{ op, ver }] : null;
}
function parseBranch(branchStr) {
  const s = branchStr.trim();
  const hyphen = /^([^\s]+)\s+-\s+([^\s]+)$/.exec(s);
  if (hyphen) {
    const lo = parsePartial(hyphen[1]);
    const hi = parsePartial(hyphen[2]);
    if (!lo || !hi || lo.major === null || hi.major === null) return null;
    const low = parseSemver(`${lo.major}.${lo.minor ?? 0}.${lo.patch ?? 0}${lo.pre ? `-${lo.pre}` : ""}`);
    if (hi.minor === null) return [{ op: ">=", ver: low }, { op: "<", ver: parseSemver(`${hi.major + 1}.0.0-0`) }];
    if (hi.patch === null) return [{ op: ">=", ver: low }, { op: "<", ver: parseSemver(`${hi.major}.${hi.minor + 1}.0-0`) }];
    return [{ op: ">=", ver: low }, { op: "<=", ver: parseSemver(`${hi.major}.${hi.minor}.${hi.patch}${hi.pre ? `-${hi.pre}` : ""}`) }];
  }
  const tokens = s.replace(/(>=|<=|>|<|=|\^|~)\s+/g, "$1").split(/\s+/).filter(Boolean);
  const comps = [];
  for (const t of tokens) {
    const ex = expandToken(t);
    if (!ex) return null;
    comps.push(...ex);
  }
  return comps;
}
function testComp(v, c) {
  const d = compareSemver(v, c.ver);
  if (c.op === "=") return d === 0;
  if (c.op === ">") return d > 0;
  if (c.op === ">=") return d >= 0;
  if (c.op === "<") return d < 0;
  if (c.op === "<=") return d <= 0;
  return false;
}
function satisfiesSemver(versionStr, rangeStr, { includePrerelease = false } = {}) {
  const v = parseSemver(versionStr);
  if (!v) return false;
  const branches = String(rangeStr ?? "*").split("||").map((b) => b.trim()).filter(Boolean);
  if (!branches.length) return true;
  for (const b of branches) {
    const comps = parseBranch(b);
    if (!comps) continue;
    const allMatch = comps.every((c) => testComp(v, c));
    if (!allMatch) continue;
    if (v.prerelease.length && !includePrerelease) {
      const tupleAllowed = comps.some(
        (c) => c.ver.prerelease.length > 0 && c.ver.major === v.major && c.ver.minor === v.minor && c.ver.patch === v.patch
      );
      if (!tupleAllowed) continue;
    }
    return true;
  }
  return false;
}
function evaluateVersions(versionsList, rangeStr, opts = {}) {
  const parsed = [];
  const invalid = [];
  for (const raw of versionsList) {
    const s = String(raw ?? "").trim();
    if (!s) continue;
    const p = parseSemver(s);
    if (!p) invalid.push(s);
    else parsed.push(p);
  }
  parsed.sort((a, b) => compareSemver(b, a));
  const rows = parsed.map((p) => ({
    version: p.version,
    raw: p.raw,
    prerelease: p.prerelease.length > 0,
    matches: satisfiesSemver(p.version, rangeStr, opts)
  }));
  const maxSatisfying = rows.find((r) => r.matches)?.version ?? null;
  return { range: rangeStr, rows, invalid, maxSatisfying, matchedCount: rows.filter((r) => r.matches).length };
}
function computeBumps(versionStr) {
  const p = parseSemver(versionStr);
  if (!p) return null;
  return {
    current: p.version,
    patch: `${p.major}.${p.minor}.${p.patch + 1}`,
    minor: `${p.major}.${p.minor + 1}.0`,
    major: `${p.major + 1}.0.0`,
    prerelease: p.prerelease.length ? `${p.major}.${p.minor}.${p.patch}` : `${p.major}.${p.minor}.${p.patch + 1}-rc.1`
  };
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-semver-range-lab";
var TAB_KIND = "semver-range-lab";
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
function TagIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "7", cy: "7", r: "1.4", fill: "currentColor" })
  ] });
}
function SemverPanel({ onClose }) {
  const [range, setRange] = (0, import_react.useState)(">=0.2.2-rc.5 <0.3.0");
  const [versionsText, setVersionsText] = (0, import_react.useState)("0.2.1\n0.2.2-rc.4\n0.2.2-rc.5\n0.2.2\n0.2.9\n0.3.0-alpha.1\n0.3.0");
  const [includePre, setIncludePre] = (0, import_react.useState)(false);
  const evalRes = (0, import_react.useMemo)(
    () => evaluateVersions(versionsText.split(/[\r\n,]+/), range, { includePrerelease: includePre }),
    [versionsText, range, includePre]
  );
  const bumps = (0, import_react.useMemo)(() => computeBumps(evalRes.maxSatisfying || "0.2.2"), [evalRes.maxSatisfying]);
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "sv-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "sv-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "SemVer Range Lab" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "sv-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { className: "sv-chk", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked: includePre, onChange: (e) => setIncludePre(e.target.checked) }),
          "includePrerelease"
        ] }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
      "input",
      {
        type: "text",
        className: "sv-input",
        value: range,
        onChange: (e) => setRange(e.target.value),
        placeholder: "e.g. ^1.4.0 || ~2.1.0",
        spellCheck: false
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 5, value: versionsText, onChange: (e) => setVersionsText(e.target.value), spellCheck: false }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "sv-stats", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
        "Matched: ",
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("b", { children: [
          evalRes.matchedCount,
          "/",
          evalRes.rows.length
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
        "Max Satisfying: ",
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: evalRes.maxSatisfying ?? "none" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "sv-list", children: evalRes.rows.map((r) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: `sv-item ${r.matches ? "is-ok" : "is-no"}`, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: r.version }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: r.matches ? "MATCH" : "NO" })
    ] }, r.version)) }),
    bumps && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "sv-bumps", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
        "Bumps from ",
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: bumps.current }),
        ":"
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("code", { children: [
        "patch ",
        bumps.patch
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("code", { children: [
        "minor ",
        bumps.minor
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("code", { children: [
        "major ",
        bumps.major
      ] })
    ] })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "sv-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "sv-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SemverPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "sv-tbtn", title: "Offline SemVer 2.0.0 Range Evaluator & Sorter", "aria-label": "SemVer Lab", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TagIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".sv-tbtn {\n  display: inline-flex; align-items: center; justify-content: center;\n  width: 28px; height: 28px; border: 0; border-radius: 6px;\n  background: transparent; color: inherit; cursor: pointer;\n}\n.sv-tbtn:hover { background: rgba(128,128,128,.16); }\n.sv-mask {\n  position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;\n  background: rgba(10,12,18,.56); backdrop-filter: blur(2px);\n}\n.sv-modal {\n  width: min(680px, 94vw); max-height: 86vh; overflow: auto; border-radius: 12px;\n  background: var(--bg-primary, #14171f); color: var(--text-primary, #e7eaf0);\n  border: 1px solid rgba(148,163,184,.25); padding: 14px;\n}\n.sv-panel { display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; }\n.sv-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }\n.sv-row { display: flex; align-items: center; gap: 6px; }\n.sv-chk { display: inline-flex; align-items: center; gap: 4px; font-size: 11.5px; }\n.sv-input, .sv-panel textarea {\n  width: 100%; box-sizing: border-box; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n  font-size: 12px; padding: 7px 9px; border-radius: 6px; border: 1px solid rgba(148,163,184,.28);\n  background: rgba(15,23,42,.38); color: inherit;\n}\n.sv-panel button {\n  border: 1px solid rgba(148,163,184,.3); border-radius: 6px; padding: 3px 9px;\n  background: rgba(148,163,184,.12); color: inherit; cursor: pointer; font-size: 12px;\n}\n.sv-stats { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; font-size: 12px; }\n.sv-list { display: flex; flex-direction: column; gap: 4px; max-height: 240px; overflow: auto; }\n.sv-item {\n  display: flex; align-items: center; justify-content: space-between;\n  padding: 5px 9px; border-radius: 6px; font-size: 12px;\n}\n.sv-item.is-ok { background: rgba(34,197,94,.14); color: #86efac; }\n.sv-item.is-no { background: rgba(148,163,184,.08); opacity: .72; }\n.sv-bumps { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; font-size: 11.5px; opacity: .88; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "semver-range-lab: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "SemVer Lab",
      guide: [{ id: "semver-range-lab", order: 51, title: () => "SemVer Range Lab", description: () => "SemVer 2.0.0 ^/~/hyphen/OR range evaluator, sorter & bump preview", icon: TagIcon }]
    });
  }, "semver-range-lab: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SemverPanel, {})
  )), "semver-range-lab: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "semver-range-lab-modal", order: 73, inject: () => ({ store }) },
    ModalHost
  )), "semver-range-lab: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "semver-range-lab-trigger", order: 50, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "semver-range-lab: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

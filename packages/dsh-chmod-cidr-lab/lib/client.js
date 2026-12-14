window.__ModuleLoader__.load({id:"dsh-chmod-cidr-lab",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/netperm-core.mjs
function parseIpv4(ipStr) {
  const parts = String(ipStr || "").trim().split(".");
  if (parts.length !== 4) throw new Error(`Invalid IPv4 address: "${ipStr}"`);
  let acc = 0;
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) throw new Error(`Invalid IPv4 octet: "${p}"`);
    const n = Number(p);
    if (n < 0 || n > 255) throw new Error(`IPv4 octet out of range: ${n}`);
    acc = (acc << 8 | n) >>> 0;
  }
  return acc;
}
function intToIpv4(num) {
  const u = num >>> 0;
  return [u >>> 24 & 255, u >>> 16 & 255, u >>> 8 & 255, u & 255].join(".");
}
function calculateCidr(cidrStr, testIp = "") {
  const m = /^\s*([^/\s]+)\/(\d{1,2})\s*$/.exec(String(cidrStr || ""));
  if (!m) throw new Error("Expected CIDR format like 192.168.1.0/24");
  const ipInt = parseIpv4(m[1]);
  const prefix = Number(m[2]);
  if (prefix < 0 || prefix > 32) throw new Error("CIDR prefix must be 0-32");
  const mask = prefix === 0 ? 0 : 4294967295 << 32 - prefix >>> 0;
  const wildcard = ~mask >>> 0;
  const network = (ipInt & mask) >>> 0;
  const broadcast = (network | wildcard) >>> 0;
  const totalAddresses = 2 ** (32 - prefix);
  const usableHosts = prefix === 32 ? 1 : prefix === 31 ? 2 : Math.max(0, totalAddresses - 2);
  const firstUsable = prefix >= 31 ? network : network + 1 >>> 0;
  const lastUsable = prefix >= 31 ? broadcast : broadcast - 1 >>> 0;
  let containsTestIp = null;
  if (testIp && String(testIp).trim()) {
    const t = parseIpv4(testIp);
    containsTestIp = (t & mask) >>> 0 === network;
  }
  return {
    cidr: `${intToIpv4(network)}/${prefix}`,
    prefix,
    netmask: intToIpv4(mask),
    wildcard: intToIpv4(wildcard),
    network: intToIpv4(network),
    broadcast: intToIpv4(broadcast),
    firstUsable: intToIpv4(firstUsable),
    lastUsable: intToIpv4(lastUsable),
    totalAddresses,
    usableHosts,
    containsTestIp
  };
}
function parseChmod(input) {
  const s = String(input || "").trim();
  let mode;
  if (/^0?[0-7]{3}$/.test(s)) {
    mode = parseInt(s.slice(-3), 8);
  } else if (/^[r-][w-][x-][r-][w-][x-][r-][w-][x-]$/.test(s)) {
    const bits = [256, 128, 64, 32, 16, 8, 4, 2, 1];
    mode = 0;
    for (let i = 0; i < 9; i += 1) {
      if (s[i] !== "-") mode |= bits[i];
    }
  } else {
    throw new Error("Expected 3-digit octal (e.g. 755) or 9-char symbolic mode (e.g. rwxr-xr-x)");
  }
  const tri = (shift) => {
    const v = mode >> shift & 7;
    return `${v & 4 ? "r" : "-"}${v & 2 ? "w" : "-"}${v & 1 ? "x" : "-"}`;
  };
  const octal = mode.toString(8).padStart(3, "0");
  const symbolic = tri(6) + tri(3) + tri(0);
  return {
    octal,
    octal4: `0${octal}`,
    symbolic,
    command: `chmod ${octal} <file>`,
    owner: { r: Boolean(mode & 256), w: Boolean(mode & 128), x: Boolean(mode & 64) },
    group: { r: Boolean(mode & 32), w: Boolean(mode & 16), x: Boolean(mode & 8) },
    other: { r: Boolean(mode & 4), w: Boolean(mode & 2), x: Boolean(mode & 1) }
  };
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-chmod-cidr-lab";
var TAB_KIND = "chmod-cidr-lab";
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
function NetIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "2", y: "2", width: "6", height: "6", rx: "1" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "16", y: "16", width: "6", height: "6", rx: "1" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "2", y: "16", width: "6", height: "6", rx: "1" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M5 8v8M8 19h8M8 5h4a2 2 0 0 1 2 2v9" })
  ] });
}
function NetPermPanel({ onClose }) {
  const [tab, setTab] = (0, import_react.useState)("cidr");
  const [cidr, setCidr] = (0, import_react.useState)("192.168.10.0/24");
  const [testIp, setTestIp] = (0, import_react.useState)("192.168.10.42");
  const [mode, setMode] = (0, import_react.useState)(493);
  const cidrRes = (0, import_react.useMemo)(() => {
    try {
      return { ok: true, ...calculateCidr(cidr, testIp) };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }, [cidr, testIp]);
  const chmodRes = (0, import_react.useMemo)(() => parseChmod(mode.toString(8).padStart(3, "0")), [mode]);
  const toggleBit = (bit) => setMode((m) => m ^ bit);
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "np-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "np-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "CIDR & Chmod Lab" }),
      onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "np-tabs", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", "aria-pressed": tab === "cidr", onClick: () => setTab("cidr"), children: "IPv4 CIDR" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", "aria-pressed": tab === "chmod", onClick: () => setTab("chmod"), children: "Unix Chmod" })
    ] }),
    tab === "cidr" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "np-card", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "np-row", style: { marginBottom: 8 }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "np-input", value: cidr, onChange: (e) => setCidr(e.target.value), placeholder: "192.168.1.0/24" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "np-input", value: testIp, onChange: (e) => setTestIp(e.target.value), placeholder: "Check IP (optional)" })
      ] }),
      cidrRes.ok ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "np-kv", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
          "Network: ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: cidrRes.cidr }),
          " \xB7 Mask: ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: cidrRes.netmask })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
          "Usable: ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("code", { children: [
            cidrRes.firstUsable,
            " \u2013 ",
            cidrRes.lastUsable
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
          "Broadcast: ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: cidrRes.broadcast }),
          " \xB7 Hosts: ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: cidrRes.usableHosts.toLocaleString() })
        ] }),
        cidrRes.containsTestIp !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: cidrRes.containsTestIp ? "np-ok" : "np-bad", children: [
          testIp,
          " ",
          cidrRes.containsTestIp ? "is INSIDE" : "is OUTSIDE",
          " ",
          cidrRes.cidr
        ] })
      ] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "np-bad", children: cidrRes.error })
    ] }),
    tab === "chmod" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "np-card", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "np-big", children: [
        chmodRes.octal,
        " ",
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: chmodRes.symbolic })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", { className: "np-tbl", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", { children: "Role" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", { children: "Read (4)" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", { children: "Write (2)" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", { children: "Exec (1)" })
        ] }) }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", { children: [
          ["Owner", 256, 128, 64],
          ["Group", 32, 16, 8],
          ["Other", 4, 2, 1]
        ].map(([role, rb, wb, xb]) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", { children: role }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked: Boolean(mode & rb), onChange: () => toggleBit(rb) }) }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked: Boolean(mode & wb), onChange: () => toggleBit(wb) }) }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked: Boolean(mode & xb), onChange: () => toggleBit(xb) }) })
        ] }, role)) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "np-row", style: { marginTop: 8 }, children: [384, 420, 493, 448].map((preset) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: () => setMode(preset), children: preset.toString(8) }, preset)) })
    ] })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "np-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "np-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(NetPermPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "np-tbtn", title: "CIDR & Chmod Lab", "aria-label": "CIDR & Chmod Lab", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(NetIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = '.np-panel { padding:12px; color:#e6edf8; font:12px/1.5 system-ui,-apple-system,sans-serif; }\n.np-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }\n.np-row { display:flex; align-items:center; gap:6px; }\n.np-tabs { display:flex; gap:6px; margin-bottom:8px; }\n.np-panel button { padding:4px 8px; border-radius:6px; border:1px solid #ffffff24; background:#192338; color:#e6edf8; cursor:pointer; font-size:11px; }\n.np-tabs button[aria-pressed="true"] { background:#2563eb33!important; border-color:#60a5fa88!important; color:#bfdbfe!important; }\n.np-card { padding:10px; border-radius:8px; border:1px solid #ffffff1a; background:#11192a; }\n.np-input { flex:1; min-width:0; background:#0e1524; color:#e6edf8; border:1px solid #ffffff28; border-radius:6px; padding:5px 8px; font:11px ui-monospace,Consolas,monospace; }\n.np-kv { display:flex; flex-direction:column; gap:5px; font-size:11px; }\n.np-kv code { color:#93c5fd; }\n.np-ok { color:#86efac; }\n.np-bad { color:#fecaca; }\n.np-big { font-size:18px; font-weight:700; margin-bottom:8px; color:#93c5fd; }\n.np-tbl { width:100%; border-collapse:collapse; font-size:11px; }\n.np-tbl th, .np-tbl td { padding:5px; border-bottom:1px solid #ffffff14; text-align:center; }\n.np-mask { position:fixed; inset:0; z-index:9998; background:#00000070; display:grid; place-items:center; padding:16px; }\n.np-modal { width:min(520px,100%); background:#0f1624; border:1px solid #2b3a59; border-radius:12px; box-shadow:0 16px 48px #000a; }\n.np-tbtn { width:28px; height:28px; display:inline-grid; place-items:center; border:0; border-radius:6px; background:transparent; color:inherit; cursor:pointer; }\n.np-tbtn:hover { background:#ffffff14; }\n';
    document.head.appendChild(style);
    return () => style.remove();
  }, "chmod-cidr-lab: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "CIDR/Chmod",
      guide: [{ id: "chmod-cidr-lab", order: 42, title: () => "CIDR & Chmod Lab", description: () => "IPv4 CIDR subnet calculator & interactive Unix chmod matrix", icon: NetIcon }]
    });
  }, "chmod-cidr-lab: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(NetPermPanel, {})
  )), "chmod-cidr-lab: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "chmod-cidr-lab-modal", order: 64, inject: () => ({ store }) },
    ModalHost
  )), "chmod-cidr-lab: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "chmod-cidr-lab-trigger", order: 59, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "chmod-cidr-lab: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

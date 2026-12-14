window.__ModuleLoader__.load({id:"dsh-curl-code-converter",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/curl-core.mjs
function tokenizeShell(cmd) {
  const cleaned = String(cmd ?? "").replace(/\\\r?\n/g, " ").trim();
  const tokens = [];
  let cur = "";
  let quote = null;
  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (quote) {
      if (quote === "'" && ch === "'") {
        quote = null;
        continue;
      }
      if (quote === '"' && ch === "\\" && i + 1 < cleaned.length) {
        cur += cleaned[++i];
        continue;
      }
      if (quote === '"' && ch === '"') {
        quote = null;
        continue;
      }
      cur += ch;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      continue;
    }
    if (ch === "\\" && i + 1 < cleaned.length) {
      cur += cleaned[++i];
      continue;
    }
    if (/\s/.test(ch)) {
      if (cur) {
        tokens.push(cur);
        cur = "";
      }
      continue;
    }
    cur += ch;
  }
  if (cur) tokens.push(cur);
  return tokens;
}
function parseCurlCommand(cmd) {
  const tokens = tokenizeShell(cmd);
  if (!tokens.length) throw new Error("Empty cURL command");
  let i = tokens[0].toLowerCase() === "curl" ? 1 : 0;
  let url = "";
  let method = null;
  const headers = {};
  const dataParts = [];
  let basicAuth = null;
  while (i < tokens.length) {
    const tok = tokens[i];
    if (tok === "-X" || tok === "--request") {
      method = String(tokens[++i] || "GET").toUpperCase();
    } else if (tok === "-I" || tok === "--head") {
      method = "HEAD";
    } else if (tok === "-H" || tok === "--header") {
      const h = String(tokens[++i] || "");
      const idx = h.indexOf(":");
      if (idx > 0) headers[h.slice(0, idx).trim()] = h.slice(idx + 1).trim();
    } else if (tok === "-A" || tok === "--user-agent") {
      headers["User-Agent"] = String(tokens[++i] || "");
    } else if (tok === "-u" || tok === "--user") {
      basicAuth = String(tokens[++i] || "");
    } else if (["-d", "--data", "--data-raw", "--data-binary", "--data-urlencode"].includes(tok)) {
      dataParts.push(String(tokens[++i] || ""));
    } else if (tok === "--json") {
      headers["Content-Type"] = "application/json";
      headers["Accept"] = "application/json";
      dataParts.push(String(tokens[++i] || ""));
    } else if (tok === "--url") {
      url = String(tokens[++i] || "");
    } else if (tok.startsWith("-")) {
      if (["-o", "--output", "-m", "--max-time", "--connect-timeout", "-b", "--cookie"].includes(tok)) i++;
    } else if (!url) {
      url = tok;
    }
    i++;
  }
  if (!url) throw new Error("No URL found in cURL command");
  const body = dataParts.length ? dataParts.join("&") : null;
  const finalMethod = method || (body !== null ? "POST" : "GET");
  let jsonBody = null;
  if (body) {
    try {
      jsonBody = JSON.parse(body);
    } catch {
      jsonBody = null;
    }
  }
  return { url, method: finalMethod, headers, body, jsonBody, basicAuth };
}
function generateClientCode(parsed, target = "fetch") {
  const { url, method, headers, body, jsonBody, basicAuth } = parsed;
  const hdrs = { ...headers };
  if (basicAuth && !Object.keys(hdrs).some((k) => k.toLowerCase() === "authorization")) {
    hdrs.Authorization = `Basic <base64(${basicAuth})>`;
  }
  if (target === "fetch") {
    const opts = { method };
    if (Object.keys(hdrs).length) opts.headers = hdrs;
    const lines2 = [`const res = await fetch(${JSON.stringify(url)}, {`, `  method: ${JSON.stringify(method)},`];
    if (Object.keys(hdrs).length) {
      lines2.push(`  headers: ${JSON.stringify(hdrs, null, 2).replace(/\n/g, "\n  ")},`);
    }
    if (body !== null) {
      lines2.push(jsonBody !== null ? `  body: JSON.stringify(${JSON.stringify(jsonBody, null, 2).replace(/\n/g, "\n  ")}),` : `  body: ${JSON.stringify(body)},`);
    }
    lines2.push("});", "const data = await res.text();", "console.log(res.status, data);");
    return lines2.join("\n");
  }
  if (target === "python") {
    const lines2 = ["import httpx", ""];
    const args = [`${JSON.stringify(method)}`, `${JSON.stringify(url)}`];
    if (Object.keys(hdrs).length) args.push(`headers=${JSON.stringify(hdrs, null, 2)}`);
    if (jsonBody !== null) args.push(`json=${JSON.stringify(jsonBody, null, 2)}`);
    else if (body !== null) args.push(`content=${JSON.stringify(body)}`);
    lines2.push(`response = httpx.request(
  ${args.join(",\n  ")}
)`);
    lines2.push("print(response.status_code, response.text)");
    return lines2.join("\n");
  }
  if (target === "go") {
    const bodyInit = body !== null ? `strings.NewReader(${JSON.stringify(body)})` : "nil";
    const lines2 = [
      "package main",
      "",
      "import (",
      '  "fmt"',
      '  "io"',
      '  "net/http"',
      ...body !== null ? ['  "strings"'] : [],
      ")",
      "",
      "func main() {",
      `  req, _ := http.NewRequest(${JSON.stringify(method)}, ${JSON.stringify(url)}, ${bodyInit})`,
      ...Object.entries(hdrs).map(([k, v]) => `  req.Header.Set(${JSON.stringify(k)}, ${JSON.stringify(v)})`),
      "  resp, err := http.DefaultClient.Do(req)",
      "  if err != nil { panic(err) }",
      "  defer resp.Body.Close()",
      "  b, _ := io.ReadAll(resp.Body)",
      "  fmt.Println(resp.StatusCode, string(b))",
      "}"
    ];
    return lines2.join("\n");
  }
  const lines = [];
  if (Object.keys(hdrs).length) {
    lines.push("$headers = @{");
    for (const [k, v] of Object.entries(hdrs)) {
      lines.push(`  ${JSON.stringify(k)} = ${JSON.stringify(v)}`);
    }
    lines.push("}");
  }
  const psArgs = [`-Method ${method}`, `-Uri ${JSON.stringify(url)}`];
  if (Object.keys(hdrs).length) psArgs.push("-Headers $headers");
  if (body !== null) psArgs.push(`-Body '${body.replace(/'/g, "''")}'`);
  lines.push(`Invoke-RestMethod ${psArgs.join(" ")}`);
  return lines.join("\n");
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-curl-code-converter";
var TAB_KIND = "curl-code-converter";
var inject = ["slots"];
var SAMPLE_CURL = `curl -X POST https://api.example.com/v1/chat/completions \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer $API_KEY" \\
  -d '{"model":"deepseek-chat","messages":[{"role":"user","content":"ping"}]}'`;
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
function TerminalSwapIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polyline", { points: "4 17 10 11 4 5" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "12", y1: "19", x2: "20", y2: "19" })
  ] });
}
function CurlConverterPanel({ onClose }) {
  const [curl, setCurl] = (0, import_react.useState)(SAMPLE_CURL);
  const [target, setTarget] = (0, import_react.useState)("fetch");
  const [notice, setNotice] = (0, import_react.useState)("");
  const result = (0, import_react.useMemo)(() => {
    try {
      const parsed = parseCurlCommand(curl);
      return { ok: true, parsed, code: generateClientCode(parsed, target) };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }, [curl, target]);
  const copyCode = async () => {
    if (!result.ok) return;
    try {
      await navigator.clipboard.writeText(result.code);
      setNotice(`Copied ${target} snippet.`);
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "crl-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "crl-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "cURL \u2192 Code Converter" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "crl-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "crl-primary", onClick: copyCode, children: "Copy Code" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { rows: 5, value: curl, onChange: (e) => setCurl(e.target.value), spellCheck: false }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "crl-row", children: [["fetch", "JS fetch()"], ["python", "Python httpx"], ["go", "Go net/http"], ["powershell", "PowerShell"]].map(([id, label]) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: target === id ? "crl-primary" : "", onClick: () => setTarget(id), children: label }, id)) }),
    !result.ok ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "crl-err", children: result.error }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "crl-pre", children: result.code }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "crl-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "crl-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "crl-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CurlConverterPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "crl-tbtn", title: "Offline cURL to fetch/Python/Go/PowerShell Converter", "aria-label": "cURL Converter", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TerminalSwapIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".crl-tbtn {\n  display: inline-flex; align-items: center; justify-content: center;\n  width: 28px; height: 28px; border: 0; border-radius: 6px;\n  background: transparent; color: inherit; cursor: pointer;\n}\n.crl-tbtn:hover { background: rgba(128,128,128,.16); }\n.crl-mask {\n  position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;\n  background: rgba(10,12,18,.56); backdrop-filter: blur(2px);\n}\n.crl-modal {\n  width: min(740px, 94vw); max-height: 86vh; overflow: auto; border-radius: 12px;\n  background: var(--bg-primary, #14171f); color: var(--text-primary, #e7eaf0);\n  border: 1px solid rgba(148,163,184,.25); padding: 14px;\n}\n.crl-panel { display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; }\n.crl-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }\n.crl-row { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }\n.crl-panel textarea {\n  width: 100%; box-sizing: border-box; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n  font-size: 12px; padding: 8px; border-radius: 6px; border: 1px solid rgba(148,163,184,.28);\n  background: rgba(15,23,42,.38); color: inherit;\n}\n.crl-panel button {\n  border: 1px solid rgba(148,163,184,.3); border-radius: 6px; padding: 3px 9px;\n  background: rgba(148,163,184,.12); color: inherit; cursor: pointer; font-size: 12px;\n}\n.crl-panel button.crl-primary { background: #2563eb; border-color: #2563eb; color: #fff; }\n.crl-err { color: #f87171; padding: 6px 8px; border-radius: 6px; background: rgba(239,68,68,.14); }\n.crl-pre {\n  margin: 0; padding: 10px; border-radius: 8px; max-height: 300px; overflow: auto;\n  background: rgba(15,23,42,.5); border: 1px solid rgba(148,163,184,.2);\n  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.5px;\n}\n.crl-notice { font-size: 11.5px; color: #38bdf8; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "curl-code-converter: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "cURL \u2192 Code",
      guide: [{ id: "curl-code-converter", order: 60, title: () => "cURL \u2192 Code Converter", description: () => "Convert cURL commands into JS fetch, Python httpx, Go net/http & PowerShell", icon: TerminalSwapIcon }]
    });
  }, "curl-code-converter: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CurlConverterPanel, {})
  )), "curl-code-converter: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "curl-code-converter-modal", order: 82, inject: () => ({ store }) },
    ModalHost
  )), "curl-code-converter: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "curl-code-converter-trigger", order: 41, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "curl-code-converter: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

window.__ModuleLoader__.load({id:"dsh-cron-systemd-gen",factory:(require)=>{var module={exports:{}};var exports=module.exports;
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

// src/systemd-core.mjs
function sanitizeName(raw) {
  return String(raw || "my-service").trim().replace(/[^A-Za-z0-9_.-]/g, "-") || "my-service";
}
function generateSystemdBundle({
  name = "my-api",
  description = "Managed background service",
  execStart = "/usr/bin/node /opt/app/server.js",
  workingDirectory = "/opt/app",
  user = "appuser",
  restart = "on-failure",
  memoryMax = "512M",
  hardened = true,
  timerOnCalendar = ""
} = {}) {
  const unitName = sanitizeName(name);
  const isTimer = Boolean(String(timerOnCalendar || "").trim());
  const serviceLines = [
    "[Unit]",
    `Description=${description}`,
    "After=network-online.target",
    "Wants=network-online.target",
    "",
    "[Service]",
    `Type=${isTimer ? "oneshot" : "simple"}`,
    `User=${user || "nobody"}`,
    `WorkingDirectory=${workingDirectory || "/opt/app"}`,
    `ExecStart=${execStart}`
  ];
  if (!isTimer) {
    serviceLines.push(`Restart=${restart || "on-failure"}`, "RestartSec=5");
  }
  if (memoryMax) serviceLines.push(`MemoryMax=${memoryMax}`);
  if (hardened) {
    serviceLines.push(
      "NoNewPrivileges=true",
      "PrivateTmp=true",
      "ProtectSystem=strict",
      "ProtectHome=read-only",
      `ReadWritePaths=${workingDirectory || "/opt/app"}`
    );
  }
  serviceLines.push("", "[Install]", "WantedBy=multi-user.target");
  const timerLines = isTimer ? [
    "[Unit]",
    `Description=Timer for ${unitName}`,
    "",
    "[Timer]",
    `OnCalendar=${timerOnCalendar.trim()}`,
    "Persistent=true",
    "RandomizedDelaySec=30s",
    "",
    "[Install]",
    "WantedBy=timers.target"
  ] : [];
  const installCmd = isTimer ? `sudo systemctl daemon-reload && sudo systemctl enable --now ${unitName}.timer` : `sudo systemctl daemon-reload && sudo systemctl enable --now ${unitName}.service`;
  return {
    unitName,
    service: serviceLines.join("\n"),
    timer: timerLines.join("\n"),
    installCmd
  };
}
function generateWindowsTask({
  name = "MyBackgroundTask",
  execStart = "node.exe server.js",
  workingDirectory = "C:\\Apps\\my-api",
  trigger = "AtLogon"
} = {}) {
  const taskName = sanitizeName(name);
  const parts = String(execStart || "node.exe").trim().split(/\s+/);
  const exe = parts[0];
  const args = parts.slice(1).join(" ");
  const trigExpr = trigger === "Daily" ? "New-ScheduledTaskTrigger -Daily -At 03:00" : trigger === "Startup" ? "New-ScheduledTaskTrigger -AtStartup" : "New-ScheduledTaskTrigger -AtLogOn";
  const actionArgs = [`-Execute ${JSON.stringify(exe)}`];
  if (args) actionArgs.push(`-Argument ${JSON.stringify(args)}`);
  if (workingDirectory) actionArgs.push(`-WorkingDirectory ${JSON.stringify(workingDirectory)}`);
  return [
    `$action = New-ScheduledTaskAction ${actionArgs.join(" ")}`,
    `$trigger = ${trigExpr}`,
    "$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)",
    `Register-ScheduledTask -TaskName ${JSON.stringify(taskName)} -Action $action -Trigger $trigger -Settings $settings -Force`
  ].join("\n");
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-cron-systemd-gen";
var TAB_KIND = "cron-systemd-gen";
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
function CogIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "12", cy: "12", r: "3" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" })
  ] });
}
function SystemdGenPanel({ onClose }) {
  const [name, setName] = (0, import_react.useState)("ai-gateway");
  const [execStart, setExecStart] = (0, import_react.useState)("/usr/bin/python3 -m uvicorn app:app --port 4000");
  const [workdir, setWorkdir] = (0, import_react.useState)("/opt/ai-gateway");
  const [calendar, setCalendar] = (0, import_react.useState)("");
  const [hardened, setHardened] = (0, import_react.useState)(true);
  const [tab, setTab] = (0, import_react.useState)("systemd");
  const [notice, setNotice] = (0, import_react.useState)("");
  const sysd = (0, import_react.useMemo)(
    () => generateSystemdBundle({ name, execStart, workingDirectory: workdir, timerOnCalendar: calendar, hardened }),
    [name, execStart, workdir, calendar, hardened]
  );
  const win = (0, import_react.useMemo)(
    () => generateWindowsTask({ name, execStart, workingDirectory: workdir, trigger: calendar ? "Daily" : "AtLogon" }),
    [name, execStart, workdir, calendar]
  );
  const output = tab === "windows" ? win : sysd.timer ? `# ${sysd.unitName}.service
${sysd.service}

# ${sysd.unitName}.timer
${sysd.timer}

# Install:
${sysd.installCmd}` : `# ${sysd.unitName}.service
${sysd.service}

# Install:
${sysd.installCmd}`;
  const copyOut = async () => {
    try {
      await navigator.clipboard.writeText(output);
      setNotice(`Copied ${tab} config.`);
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "syd-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "syd-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "systemd & Task Gen" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "syd-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: tab === "systemd" ? "syd-primary" : "", onClick: () => setTab("systemd"), children: "systemd" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: tab === "windows" ? "syd-primary" : "", onClick: () => setTab("windows"), children: "Windows PS" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: copyOut, children: "Copy" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "syd-grid", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "text", value: name, onChange: (e) => setName(e.target.value), placeholder: "Service name" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "text", value: workdir, onChange: (e) => setWorkdir(e.target.value), placeholder: "WorkingDirectory" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "text", value: execStart, onChange: (e) => setExecStart(e.target.value), placeholder: "ExecStart command" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "text", value: calendar, onChange: (e) => setCalendar(e.target.value), placeholder: "Optional OnCalendar (e.g. *-*-* 03:00:00)" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { className: "syd-chk", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked: hardened, onChange: (e) => setHardened(e.target.checked) }),
      "Enable systemd sandboxing (NoNewPrivileges, ProtectSystem=strict, PrivateTmp)"
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "syd-pre", children: output }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "syd-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "syd-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "syd-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SystemdGenPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "syd-tbtn", title: "Hardened systemd Unit & Windows Scheduled Task Generator", "aria-label": "systemd Gen", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CogIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = '.syd-tbtn {\n  display: inline-flex; align-items: center; justify-content: center;\n  width: 28px; height: 28px; border: 0; border-radius: 6px;\n  background: transparent; color: inherit; cursor: pointer;\n}\n.syd-tbtn:hover { background: rgba(128,128,128,.16); }\n.syd-mask {\n  position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;\n  background: rgba(10,12,18,.56); backdrop-filter: blur(2px);\n}\n.syd-modal {\n  width: min(740px, 94vw); max-height: 86vh; overflow: auto; border-radius: 12px;\n  background: var(--bg-primary, #14171f); color: var(--text-primary, #e7eaf0);\n  border: 1px solid rgba(148,163,184,.25); padding: 14px;\n}\n.syd-panel { display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; }\n.syd-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }\n.syd-row { display: flex; align-items: center; gap: 6px; }\n.syd-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }\n.syd-panel input[type="text"] {\n  width: 100%; box-sizing: border-box; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n  font-size: 12px; padding: 6px 8px; border-radius: 6px; border: 1px solid rgba(148,163,184,.28);\n  background: rgba(15,23,42,.38); color: inherit;\n}\n.syd-chk { display: inline-flex; align-items: center; gap: 6px; font-size: 11.5px; opacity: .9; }\n.syd-panel button {\n  border: 1px solid rgba(148,163,184,.3); border-radius: 6px; padding: 3px 9px;\n  background: rgba(148,163,184,.12); color: inherit; cursor: pointer; font-size: 12px;\n}\n.syd-panel button.syd-primary { background: #2563eb; border-color: #2563eb; color: #fff; }\n.syd-pre {\n  margin: 0; padding: 10px; border-radius: 8px; max-height: 300px; overflow: auto;\n  background: rgba(15,23,42,.5); border: 1px solid rgba(148,163,184,.2);\n  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.5px;\n}\n.syd-notice { font-size: 11.5px; color: #38bdf8; }\n';
    document.head.appendChild(style);
    return () => style.remove();
  }, "cron-systemd-gen: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "systemd Gen",
      guide: [{ id: "cron-systemd-gen", order: 66, title: () => "systemd & Task Gen", description: () => "Hardened Linux systemd .service/.timer & Windows Task Scheduler builder", icon: CogIcon }]
    });
  }, "cron-systemd-gen: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SystemdGenPanel, {})
  )), "cron-systemd-gen: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "cron-systemd-gen-modal", order: 88, inject: () => ({ store }) },
    ModalHost
  )), "cron-systemd-gen: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "cron-systemd-gen-trigger", order: 35, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "cron-systemd-gen: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map

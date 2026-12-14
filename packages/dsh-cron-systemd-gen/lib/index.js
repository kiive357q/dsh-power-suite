// src/systemd-core.mjs
function sanitizeName(raw) {
  return String(raw || "my-service").trim().replace(/[^A-Za-z0-9_.-]/g, "-") || "my-service";
}
function generateSystemdBundle({
  name: name2 = "my-api",
  description = "Managed background service",
  execStart = "/usr/bin/node /opt/app/server.js",
  workingDirectory = "/opt/app",
  user = "appuser",
  restart = "on-failure",
  memoryMax = "512M",
  hardened = true,
  timerOnCalendar = ""
} = {}) {
  const unitName = sanitizeName(name2);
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
  name: name2 = "MyBackgroundTask",
  execStart = "node.exe server.js",
  workingDirectory = "C:\\Apps\\my-api",
  trigger = "AtLogon"
} = {}) {
  const taskName = sanitizeName(name2);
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

// src/index.mjs
var name = "cron-systemd-gen";
var inject = ["webServer"];
function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store"
  });
  res.end(body);
}
async function readJsonBody(req, maxBytes = 64 * 1024) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) {
      const err = new Error("Payload too large");
      err.status = 413;
      throw err;
    }
    chunks.push(chunk);
  }
  if (!size) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
async function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: "prefix",
    path: "/systemd-gen-api",
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, "http://127.0.0.1").pathname.slice("/systemd-gen-api".length) || "/";
        if (req.method === "POST" && sub === "/generate") {
          const body = await readJsonBody(req);
          const systemd = generateSystemdBundle(body);
          const winTask = generateWindowsTask(body);
          sendJson(res, 200, { ok: true, systemd, winTask });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "cron-systemd-gen: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "systemd-gen",
      description: "Generate a hardened Linux systemd .service unit offline (zero tokens)",
      input: "<service-name> <exec-start-cmd>",
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? "").trim();
        const sp = raw.search(/\s/);
        if (sp === -1) return { kind: "error", text: "Usage: /systemd-gen my-api /usr/bin/node /opt/app/index.js" };
        const svcName = raw.slice(0, sp).trim();
        const execStart = raw.slice(sp + 1).trim();
        const b = generateSystemdBundle({ name: svcName, execStart, hardened: true });
        return { kind: "success", text: `# /etc/systemd/system/${b.unitName}.service
${b.service}

# Enable:
${b.installCmd}` };
      }
    }), "cron-systemd-gen: /systemd-gen");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

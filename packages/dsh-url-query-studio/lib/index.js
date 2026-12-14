// src/url-core.mjs
var TRACKING_KEYS = /* @__PURE__ */ new Set([
  "fbclid",
  "gclid",
  "dclid",
  "gbraid",
  "wbraid",
  "msclkid",
  "yclid",
  "ttclid",
  "mc_cid",
  "mc_eid",
  "igshid",
  "spm",
  "si",
  "ref_src",
  "ref_url",
  "vero_id",
  "_hsenc",
  "_hsmi",
  "mkt_tok"
]);
function isTrackingParam(key) {
  const k = String(key ?? "").toLowerCase();
  return k.startsWith("utm_") || TRACKING_KEYS.has(k);
}
function parseUrlBreakdown(rawUrl) {
  const u = new URL(String(rawUrl ?? "").trim());
  const params = [];
  for (const [key, value] of u.searchParams.entries()) {
    params.push({ key, value, isTracker: isTrackingParam(key) });
  }
  const warnings = [];
  if (u.username || u.password) warnings.push("Embedded credentials in URL (security risk).");
  if (u.hostname.split(".").some((label) => label.startsWith("xn--"))) {
    warnings.push(`Punycode / IDN label detected in host "${u.hostname}" (check for homograph spoofing).`);
  }
  const trackerCount = params.filter((p) => p.isTracker).length;
  return {
    href: u.href,
    protocol: u.protocol,
    hostname: u.hostname,
    port: u.port || "",
    pathname: u.pathname,
    hash: u.hash,
    hasCredentials: Boolean(u.username || u.password),
    params,
    trackerCount,
    warnings
  };
}
function cleanTrackingUrl(rawUrl, { sortParams = false } = {}) {
  const u = new URL(String(rawUrl ?? "").trim());
  const removed = [];
  const kept = [];
  for (const [k, v] of u.searchParams.entries()) {
    if (isTrackingParam(k)) removed.push(k);
    else kept.push([k, v]);
  }
  if (sortParams) kept.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));
  u.search = "";
  for (const [k, v] of kept) u.searchParams.append(k, v);
  return { cleanUrl: u.toString(), removed, removedCount: removed.length, keptCount: kept.length };
}

// src/index.mjs
var name = "url-query-studio";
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
async function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: "prefix",
    path: "/url-studio-api",
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, "http://127.0.0.1");
        const sub = url.pathname.slice("/url-studio-api".length) || "/";
        if (req.method === "GET" && sub === "/parse") {
          const target = url.searchParams.get("u");
          if (!target) {
            sendJson(res, 400, { ok: false, error: "Missing ?u=" });
            return;
          }
          sendJson(res, 200, { ok: true, parsed: parseUrlBreakdown(target), cleaned: cleanTrackingUrl(target) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "url-query-studio: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "url-parse",
      description: "Inspect URL components, query params, trackers & IDN/credential warnings offline (zero tokens)",
      input: "<url>",
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? "").trim();
        if (!raw) return { kind: "error", text: "Usage: /url-parse <https://...>" };
        try {
          const p = parseUrlBreakdown(raw);
          const lines = [
            `Host: ${p.protocol}//${p.hostname}${p.port ? `:${p.port}` : ""} | Path: ${p.pathname}${p.hash}`,
            `Query params (${p.params.length}, trackers=${p.trackerCount}):`,
            ...p.params.slice(0, 20).map((kv) => `  ${kv.key} = ${kv.value}${kv.isTracker ? " [TRACKER]" : ""}`)
          ];
          if (p.warnings.length) lines.push(`Warnings: ${p.warnings.join("; ")}`);
          return { kind: "success", text: lines.join("\n") };
        } catch (err) {
          return { kind: "error", text: `Invalid URL: ${err.message}` };
        }
      }
    }), "url-query-studio: /url-parse");
    cmdCtx.effect(() => commands.register({
      name: "url-clean",
      description: "Strip UTM/fbclid/gclid/spm/si tracking query parameters from a URL offline (zero tokens)",
      input: "<url>",
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? "").trim();
        if (!raw) return { kind: "error", text: "Usage: /url-clean <https://...>" };
        try {
          const c = cleanTrackingUrl(raw, { sortParams: true });
          return {
            kind: "success",
            text: `Clean URL (removed ${c.removedCount} tracker(s): ${c.removed.join(", ") || "none"}):
${c.cleanUrl}`
          };
        } catch (err) {
          return { kind: "error", text: `Invalid URL: ${err.message}` };
        }
      }
    }), "url-query-studio: /url-clean");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

// src/http-core.mjs
var HTTP_STATUS_CODES = [
  { code: 100, phrase: "Continue", retryable: false, cacheable: false, summary: "Client should continue sending request body." },
  { code: 101, phrase: "Switching Protocols", retryable: false, cacheable: false, summary: "Server agreed to upgrade protocol (e.g. WebSocket)." },
  { code: 200, phrase: "OK", retryable: false, cacheable: true, summary: "Request succeeded." },
  { code: 201, phrase: "Created", retryable: false, cacheable: false, summary: "Resource created; check Location header." },
  { code: 202, phrase: "Accepted", retryable: false, cacheable: false, summary: "Accepted for asynchronous processing." },
  { code: 204, phrase: "No Content", retryable: false, cacheable: false, summary: "Succeeded with empty response body." },
  { code: 206, phrase: "Partial Content", retryable: false, cacheable: true, summary: "Byte-range slice returned." },
  { code: 301, phrase: "Moved Permanently", retryable: false, cacheable: true, summary: "Permanent redirect (clients may change POST to GET)." },
  { code: 302, phrase: "Found", retryable: false, cacheable: false, summary: "Temporary redirect." },
  { code: 304, phrase: "Not Modified", retryable: false, cacheable: true, summary: "Cached representation still valid (ETag/Last-Modified)." },
  { code: 307, phrase: "Temporary Redirect", retryable: false, cacheable: false, summary: "Temporary redirect preserving HTTP method & body." },
  { code: 308, phrase: "Permanent Redirect", retryable: false, cacheable: true, summary: "Permanent redirect preserving HTTP method & body." },
  { code: 400, phrase: "Bad Request", retryable: false, cacheable: false, summary: "Malformed syntax or invalid parameters." },
  { code: 401, phrase: "Unauthorized", retryable: false, cacheable: false, summary: "Authentication required or credentials invalid." },
  { code: 403, phrase: "Forbidden", retryable: false, cacheable: false, summary: "Authenticated caller lacks permission." },
  { code: 404, phrase: "Not Found", retryable: false, cacheable: true, summary: "Target resource does not exist." },
  { code: 405, phrase: "Method Not Allowed", retryable: false, cacheable: true, summary: "HTTP method unsupported for endpoint (see Allow header)." },
  { code: 408, phrase: "Request Timeout", retryable: true, cacheable: false, summary: "Server timed out waiting for client request." },
  { code: 409, phrase: "Conflict", retryable: false, cacheable: false, summary: "State/version conflict (e.g. optimistic lock or duplicate key)." },
  { code: 410, phrase: "Gone", retryable: false, cacheable: true, summary: "Resource permanently deleted." },
  { code: 413, phrase: "Content Too Large", retryable: false, cacheable: false, summary: "Request payload exceeds server limit." },
  { code: 415, phrase: "Unsupported Media Type", retryable: false, cacheable: false, summary: "Content-Type or Content-Encoding not supported." },
  { code: 418, phrase: "I'm a teapot", retryable: false, cacheable: false, summary: "RFC 2324 Easter egg status." },
  { code: 422, phrase: "Unprocessable Content", retryable: false, cacheable: false, summary: "Syntax valid, but semantic/schema validation failed." },
  { code: 429, phrase: "Too Many Requests", retryable: true, cacheable: false, summary: "Rate limit exceeded; honor Retry-After with jittered backoff." },
  { code: 451, phrase: "Unavailable For Legal Reasons", retryable: false, cacheable: true, summary: "Blocked due to legal demand." },
  { code: 500, phrase: "Internal Server Error", retryable: true, cacheable: false, summary: "Unhandled server-side failure." },
  { code: 501, phrase: "Not Implemented", retryable: false, cacheable: true, summary: "Server does not support the requested functionality." },
  { code: 502, phrase: "Bad Gateway", retryable: true, cacheable: false, summary: "Invalid response received from upstream server." },
  { code: 503, phrase: "Service Unavailable", retryable: true, cacheable: false, summary: "Temporarily overloaded or in maintenance; check Retry-After." },
  { code: 504, phrase: "Gateway Timeout", retryable: true, cacheable: false, summary: "Upstream server failed to respond in time." }
];
function lookupHttpStatus(query) {
  const q = String(query ?? "").trim().toLowerCase();
  if (!q) return HTTP_STATUS_CODES;
  const num = Number(q);
  if (!Number.isNaN(num) && Number.isInteger(num)) {
    const exact = HTTP_STATUS_CODES.filter((s) => s.code === num);
    if (exact.length) return exact;
    return HTTP_STATUS_CODES.filter((s) => String(s.code).startsWith(q));
  }
  return HTTP_STATUS_CODES.filter(
    (s) => String(s.code).includes(q) || s.phrase.toLowerCase().includes(q) || s.summary.toLowerCase().includes(q)
  );
}
var SECURITY_CHECKS = [
  { key: "strict-transport-security", weight: 20, label: "HSTS", fix: "Strict-Transport-Security: max-age=31536000; includeSubDomains" },
  { key: "content-security-policy", weight: 25, label: "CSP", fix: "Content-Security-Policy: default-src 'self'; object-src 'none'" },
  { key: "x-content-type-options", weight: 15, label: "NoSniff", fix: "X-Content-Type-Options: nosniff" },
  { key: "x-frame-options", weight: 12, label: "Frame Guard", fix: "X-Frame-Options: DENY" },
  { key: "referrer-policy", weight: 10, label: "Referrer Policy", fix: "Referrer-Policy: strict-origin-when-cross-origin" },
  { key: "permissions-policy", weight: 10, label: "Permissions Policy", fix: "Permissions-Policy: camera=(), microphone=(), geolocation=()" },
  { key: "cross-origin-opener-policy", weight: 8, label: "COOP", fix: "Cross-Origin-Opener-Policy: same-origin" }
];
function auditSecurityHeaders(rawText) {
  const headers = /* @__PURE__ */ new Map();
  for (const line of String(rawText ?? "").split(/\r?\n/)) {
    const idx = line.indexOf(":");
    if (idx <= 0) continue;
    const k = line.slice(0, idx).trim().toLowerCase();
    const v = line.slice(idx + 1).trim();
    if (k && !k.startsWith("http/")) headers.set(k, v);
  }
  let score = 0;
  const findings = [];
  for (const chk of SECURITY_CHECKS) {
    const val = headers.get(chk.key);
    if (val) {
      score += chk.weight;
      findings.push({ header: chk.key, status: "pass", value: val, weight: chk.weight });
    } else {
      findings.push({ header: chk.key, status: "missing", fix: chk.fix, weight: chk.weight });
    }
  }
  const leaks = [];
  for (const leaky of ["server", "x-powered-by", "x-aspnet-version"]) {
    if (headers.has(leaky)) {
      leaks.push(`${leaky}: ${headers.get(leaky)}`);
      score = Math.max(0, score - 5);
    }
  }
  const grade = score >= 92 ? "A+" : score >= 80 ? "A" : score >= 65 ? "B" : score >= 50 ? "C" : score >= 30 ? "D" : "F";
  return { score, grade, headerCount: headers.size, findings, leaks };
}
function buildCorsHeaders({
  origin = "https://app.example.com",
  methods = ["GET", "POST", "OPTIONS"],
  headers = ["Content-Type", "Authorization"],
  credentials = false,
  maxAge = 600
} = {}) {
  const cleanOrigin = String(origin || "*").trim();
  const warnings = [];
  if (cleanOrigin === "*" && credentials) {
    warnings.push('Spec conflict: Access-Control-Allow-Origin cannot be "*" when Access-Control-Allow-Credentials is true.');
  }
  const lines = [
    `Access-Control-Allow-Origin: ${cleanOrigin}`,
    `Access-Control-Allow-Methods: ${methods.join(", ")}`,
    `Access-Control-Allow-Headers: ${headers.join(", ")}`,
    `Access-Control-Max-Age: ${Number(maxAge) || 600}`
  ];
  if (credentials) lines.push("Access-Control-Allow-Credentials: true");
  if (cleanOrigin !== "*") lines.push("Vary: Origin");
  return { lines, text: lines.join("\n"), warnings };
}

// src/index.mjs
var name = "http-status-headers";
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
async function readJsonBody(req, maxBytes = 128 * 1024) {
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
    path: "/http-ref-api",
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, "http://127.0.0.1");
        const sub = url.pathname.slice("/http-ref-api".length) || "/";
        if (req.method === "GET" && sub === "/status") {
          const q = url.searchParams.get("q") || "";
          sendJson(res, 200, { ok: true, results: lookupHttpStatus(q) });
          return;
        }
        if (req.method === "POST" && sub === "/audit") {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, ...auditSecurityHeaders(body.headers ?? "") });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "http-status-headers: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "http-code",
      description: "Lookup RFC HTTP status codes by number or keyword offline (zero tokens)",
      input: "<code-or-keyword>",
      handler: async (inv) => {
        const q = String(inv?.rawInput ?? "").trim();
        const matches = lookupHttpStatus(q);
        if (!matches.length) return { kind: "error", text: `No HTTP status matched "${q}".` };
        const lines = matches.slice(0, 12).map(
          (s) => `${s.code} ${s.phrase} [retry=${s.retryable ? "yes" : "no"}, cache=${s.cacheable ? "yes" : "no"}] \u2014 ${s.summary}`
        );
        return { kind: "success", text: lines.join("\n") };
      }
    }), "http-status-headers: /http-code");
    cmdCtx.effect(() => commands.register({
      name: "cors-gen",
      description: "Generate RFC-compliant CORS response headers with credentials validation (zero tokens)",
      input: "<origin> [methods=GET,POST,OPTIONS]",
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? "").trim().split(/\s+/).filter(Boolean);
        const origin = parts[0] || "https://app.example.com";
        const methods = parts[1] ? parts[1].split(",").map((m) => m.trim().toUpperCase()).filter(Boolean) : ["GET", "POST", "OPTIONS"];
        const res = buildCorsHeaders({ origin, methods, credentials: origin !== "*" });
        return { kind: "success", text: res.text };
      }
    }), "http-status-headers: /cors-gen");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

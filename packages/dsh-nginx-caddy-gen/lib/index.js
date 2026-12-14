// src/proxy-core.mjs
function cleanHost(val, fallback) {
  return String(val || fallback).trim().replace(/[\r\n;{}\s]+/g, "") || fallback;
}
function generateNginxConfig({
  domain = "api.example.com",
  upstream = "http://127.0.0.1:4000",
  websocket = true,
  sseStreaming = true,
  securityHeaders = true,
  maxBodyMb = 50,
  tls = true
} = {}) {
  const host = cleanHost(domain, "api.example.com");
  const up = cleanHost(upstream, "http://127.0.0.1:4000");
  const lines = [];
  if (tls) {
    lines.push(
      "server {",
      "  listen 80;",
      `  server_name ${host};`,
      "  return 301 https://$host$request_uri;",
      "}",
      "",
      "server {",
      "  listen 443 ssl http2;",
      `  server_name ${host};`,
      `  ssl_certificate /etc/letsencrypt/live/${host}/fullchain.pem;`,
      `  ssl_certificate_key /etc/letsencrypt/live/${host}/privkey.pem;`,
      "  ssl_protocols TLSv1.2 TLSv1.3;"
    );
  } else {
    lines.push("server {", "  listen 80;", `  server_name ${host};`);
  }
  lines.push(`  client_max_body_size ${Math.max(1, Number(maxBodyMb) || 50)}M;`);
  if (securityHeaders) {
    lines.push(
      '  add_header X-Content-Type-Options "nosniff" always;',
      '  add_header X-Frame-Options "DENY" always;',
      '  add_header Referrer-Policy "strict-origin-when-cross-origin" always;'
    );
    if (tls) lines.push('  add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;');
  }
  lines.push(
    "",
    "  location / {",
    `    proxy_pass ${up};`,
    "    proxy_http_version 1.1;",
    "    proxy_set_header Host $host;",
    "    proxy_set_header X-Real-IP $remote_addr;",
    "    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;",
    "    proxy_set_header X-Forwarded-Proto $scheme;"
  );
  if (websocket) {
    lines.push(
      "    proxy_set_header Upgrade $http_upgrade;",
      '    proxy_set_header Connection "upgrade";'
    );
  }
  if (sseStreaming) {
    lines.push(
      "    # Unbuffered SSE / LLM token streaming",
      "    proxy_buffering off;",
      "    proxy_cache off;",
      "    chunked_transfer_encoding on;",
      "    proxy_read_timeout 600s;"
    );
  }
  lines.push("  }", "}");
  return lines.join("\n");
}
function generateCaddyfile({
  domain = "api.example.com",
  upstream = "127.0.0.1:4000",
  sseStreaming = true,
  securityHeaders = true
} = {}) {
  const host = cleanHost(domain, "api.example.com");
  const up = cleanHost(upstream, "127.0.0.1:4000").replace(/^https?:\/\//, "");
  const lines = [`${host} {`, "  encode zstd gzip"];
  if (securityHeaders) {
    lines.push(
      "  header {",
      '    Strict-Transport-Security "max-age=31536000; includeSubDomains"',
      '    X-Content-Type-Options "nosniff"',
      '    X-Frame-Options "DENY"',
      '    Referrer-Policy "strict-origin-when-cross-origin"',
      "    -Server",
      "  }"
    );
  }
  if (sseStreaming) {
    lines.push(`  reverse_proxy ${up} {`, "    flush_interval -1", "  }");
  } else {
    lines.push(`  reverse_proxy ${up}`);
  }
  lines.push("}");
  return lines.join("\n");
}

// src/index.mjs
var name = "nginx-caddy-gen";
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
    path: "/proxy-gen-api",
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, "http://127.0.0.1").pathname.slice("/proxy-gen-api".length) || "/";
        if (req.method === "POST" && sub === "/generate") {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, nginx: generateNginxConfig(body), caddy: generateCaddyfile(body) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "nginx-caddy-gen: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "nginx-proxy",
      description: "Generate a TLS + WebSocket + SSE-ready Nginx reverse proxy config offline (zero tokens)",
      input: "<domain> <upstream-url>",
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? "").trim().split(/\s+/).filter(Boolean);
        if (parts.length < 2) return { kind: "error", text: "Usage: /nginx-proxy api.example.com http://127.0.0.1:4000" };
        return { kind: "success", text: generateNginxConfig({ domain: parts[0], upstream: parts[1] }) };
      }
    }), "nginx-caddy-gen: /nginx-proxy");
    cmdCtx.effect(() => commands.register({
      name: "caddy-proxy",
      description: "Generate a hardened Caddyfile reverse proxy with SSE unbuffered flush offline (zero tokens)",
      input: "<domain> <upstream-host-port>",
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? "").trim().split(/\s+/).filter(Boolean);
        if (parts.length < 2) return { kind: "error", text: "Usage: /caddy-proxy api.example.com 127.0.0.1:4000" };
        return { kind: "success", text: generateCaddyfile({ domain: parts[0], upstream: parts[1] }) };
      }
    }), "nginx-caddy-gen: /caddy-proxy");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map

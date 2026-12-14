// Offline Nginx & Caddy reverse-proxy config generator (WebSocket + SSE AI streaming)

function cleanHost(val, fallback) {
  return String(val || fallback).trim().replace(/[\r\n;{}\s]+/g, '') || fallback;
}

export function generateNginxConfig({
  domain = 'api.example.com',
  upstream = 'http://127.0.0.1:4000',
  websocket = true,
  sseStreaming = true,
  securityHeaders = true,
  maxBodyMb = 50,
  tls = true,
} = {}) {
  const host = cleanHost(domain, 'api.example.com');
  const up = cleanHost(upstream, 'http://127.0.0.1:4000');
  const lines = [];

  if (tls) {
    lines.push(
      'server {',
      '  listen 80;',
      `  server_name ${host};`,
      '  return 301 https://$host$request_uri;',
      '}',
      '',
      'server {',
      '  listen 443 ssl http2;',
      `  server_name ${host};`,
      `  ssl_certificate /etc/letsencrypt/live/${host}/fullchain.pem;`,
      `  ssl_certificate_key /etc/letsencrypt/live/${host}/privkey.pem;`,
      '  ssl_protocols TLSv1.2 TLSv1.3;',
    );
  } else {
    lines.push('server {', '  listen 80;', `  server_name ${host};`);
  }

  lines.push(`  client_max_body_size ${Math.max(1, Number(maxBodyMb) || 50)}M;`);

  if (securityHeaders) {
    lines.push(
      '  add_header X-Content-Type-Options "nosniff" always;',
      '  add_header X-Frame-Options "DENY" always;',
      '  add_header Referrer-Policy "strict-origin-when-cross-origin" always;',
    );
    if (tls) lines.push('  add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;');
  }

  lines.push(
    '',
    '  location / {',
    `    proxy_pass ${up};`,
    '    proxy_http_version 1.1;',
    '    proxy_set_header Host $host;',
    '    proxy_set_header X-Real-IP $remote_addr;',
    '    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;',
    '    proxy_set_header X-Forwarded-Proto $scheme;',
  );

  if (websocket) {
    lines.push(
      '    proxy_set_header Upgrade $http_upgrade;',
      '    proxy_set_header Connection "upgrade";',
    );
  }
  if (sseStreaming) {
    lines.push(
      '    # Unbuffered SSE / LLM token streaming',
      '    proxy_buffering off;',
      '    proxy_cache off;',
      '    chunked_transfer_encoding on;',
      '    proxy_read_timeout 600s;',
    );
  }

  lines.push('  }', '}');
  return lines.join('\n');
}

export function generateCaddyfile({
  domain = 'api.example.com',
  upstream = '127.0.0.1:4000',
  sseStreaming = true,
  securityHeaders = true,
} = {}) {
  const host = cleanHost(domain, 'api.example.com');
  const up = cleanHost(upstream, '127.0.0.1:4000').replace(/^https?:\/\//, '');
  const lines = [`${host} {`, '  encode zstd gzip'];

  if (securityHeaders) {
    lines.push(
      '  header {',
      '    Strict-Transport-Security "max-age=31536000; includeSubDomains"',
      '    X-Content-Type-Options "nosniff"',
      '    X-Frame-Options "DENY"',
      '    Referrer-Policy "strict-origin-when-cross-origin"',
      '    -Server',
      '  }',
    );
  }

  if (sseStreaming) {
    lines.push(`  reverse_proxy ${up} {`, '    flush_interval -1', '  }');
  } else {
    lines.push(`  reverse_proxy ${up}`);
  }
  lines.push('}');
  return lines.join('\n');
}

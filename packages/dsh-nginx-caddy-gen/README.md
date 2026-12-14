# dsh-nginx-caddy-gen

Offline production Nginx and Caddy reverse-proxy configuration generator with WebSocket upgrade headers, unbuffered SSE / LLM token streaming (`proxy_buffering off` / `flush_interval -1`), and TLS security headers for DeepSeek Harness (`0.2.2-rc.5+`).

## Zero-Token Slash Commands
- `/nginx-proxy <domain> <upstream-url>` — Generates a hardened Nginx reverse-proxy block.
- `/caddy-proxy <domain> <upstream-host-port>` — Generates a hardened Caddyfile block.

## License
MIT © 2026 kiive357q

# dsh-csp-sri-builder

Offline Content-Security-Policy (CSP) XSS-bypass auditor and W3C Subresource Integrity (`sha256-`, `sha384-`, `sha512-`) generator for DeepSeek Harness (`0.2.2-rc.5+`).

## Zero-Token Slash Commands
- `/sri <file-or-text>` — Computes `sha256`/`sha384`/`sha512` SRI attributes and `<script integrity="...">` tag.
- `/csp-audit <csp-policy>` — Grades a CSP header from 0 to 100.

## License
MIT © 2026 kiive357q

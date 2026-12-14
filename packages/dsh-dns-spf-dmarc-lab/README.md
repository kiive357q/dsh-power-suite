# dsh-dns-spf-dmarc-lab

Offline DNS email and domain security workbench for DeepSeek Harness (`0.2.2-rc.5+`): RFC 7208 SPF 10-lookup and `+all` anti-spoofing auditor, DMARC TXT policy builder, and CAA TLS certificate authority record generator.

## Zero-Token Slash Commands
- `/spf-check <v=spf1 ...>` — Audits an SPF record locally.
- `/dmarc-gen <domain> <ruaEmail> [policy]` — Emits BIND-compatible DMARC and CAA zone lines.

## License
MIT © 2026 kiive357q

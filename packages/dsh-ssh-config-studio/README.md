# dsh-ssh-config-studio

Offline OpenSSH `config` parser, security auditor (`StrictHostKeyChecking no`, wildcard `ForwardAgent yes`, duplicate `Host` aliases), and keepalive SSH local port-forwarding command builder for DeepSeek Harness (`0.2.2-rc.5+`).

## Zero-Token Slash Commands
- `/ssh-audit <ssh-config-file>` — Audits an OpenSSH config file offline without reading private keys.
- `/ssh-tunnel <localPort> <targetHost:port> <jumpHost>` — Generates a safe `-N -L 127.0.0.1:...` tunnel command.

## License
MIT © 2026 kiive357q

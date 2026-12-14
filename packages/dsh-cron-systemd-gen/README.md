# dsh-cron-systemd-gen

Offline hardened Linux `systemd` `.service` / `.timer` unit generator (`NoNewPrivileges`, `ProtectSystem=strict`, `PrivateTmp`) and Windows PowerShell `Register-ScheduledTask` builder for DeepSeek Harness (`0.2.2-rc.5+`).

## Zero-Token Slash Command
- `/systemd-gen <service-name> <exec-start-cmd>` — Emits a hardened systemd service unit and `systemctl` enable command.

## License
MIT © 2026 kiive357q

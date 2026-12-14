# dsh-api-rate-backoff-sim

Offline SRE reliability workbench for DeepSeek Harness (`0.2.2-rc.5+`): exponential backoff + full/equal jitter latency simulator and SLA uptime error-budget calculator.

## Zero-Token Slash Commands
- `/sla <uptime-pct>` — Computes daily/weekly/monthly/yearly downtime budgets and failed-per-million budget.
- `/backoff [baseMs] [maxMs] [attempts]` — Simulates exponential backoff retry schedules.

## License
MIT © 2026 kiive357q

# dsh-power-suite

[English](README.md) · [简体中文](README.zh-CN.md)

**A curated monorepo of zero-bloat, offline-first developer & productivity plugins for DeepSeek Harness (`0.2.2-rc.5+`).**

Every plugin in `packages/` ships with:
- Native DSH `0.2.2-rc.5+` right-sidebar tab + 28px conversation toolbar modal trigger
- Zero-token native slash commands
- Prebuilt standalone `.tgz` tarball attached to [GitHub Releases](https://github.com/kiive357q/dsh-power-suite/releases)
- Automated Node `node:test` verification suite & zero external runtime bloat

## Included Plugins

| Plugin | Version | Highlights | Slash Commands |
| --- | --- | --- | --- |
| [`dsh-sqlite-studio`](packages/dsh-sqlite-studio) | `0.1.0` | Zero-dependency Node 22 `node:sqlite` read-only SQLite explorer, table chips, safe SQL runner & Markdown table copy | `/sqlite-schema`, `/sql` |
| [`dsh-regex-cron-lab`](packages/dsh-regex-cron-lab) | `0.1.0` | Offline Regex debugger, deterministic UTC 5-field Cron next-runs evaluator, offline JWT decoder, Epoch/Base64 codec | `/cron`, `/regex`, `/jwt` |
| [`dsh-mermaid-studio`](packages/dsh-mermaid-studio) | `0.1.0` | Offline Mermaid syntax linter, zero-CDN pure-SVG flowchart & sequence diagram renderer, 6 curated templates | `/mermaid-check` |
| [`dsh-session-exporter`](packages/dsh-session-exporter) | `0.1.0` | Export active DSH sessions to Markdown (YAML frontmatter), dark/light standalone HTML, or JSON with auto secret redaction | `/export-dir` |

## Quick Install

Download any `.tgz` package you want from [Releases](https://github.com/kiive357q/dsh-power-suite/releases) and add it via DSH Plugin Manager or CLI:

```bash
dsh plugin --profile desktop add ./dsh-sqlite-studio-0.1.0.tgz
dsh plugin --profile desktop add ./dsh-regex-cron-lab-0.1.0.tgz
dsh plugin --profile desktop add ./dsh-mermaid-studio-0.1.0.tgz
dsh plugin --profile desktop add ./dsh-session-exporter-0.1.0.tgz
```

## Build, Test & Pack All Plugins

```bash
npm run build:all
npm run test:all
npm run pack:all
```

## Related Standalone DSH Plugins by `kiive357q`

- [`dsh-prompt-firewall`](https://github.com/kiive357q/dsh-prompt-firewall) — Real-time XPIA, privilege-escalation, secret-leak & custom-regex firewall
- [`dsh-diff-review`](https://github.com/kiive357q/dsh-diff-review) — Unified & Side-by-Side Git diff, commit inspector & branch workbench
- [`dsh-context-budget`](https://github.com/kiive357q/dsh-context-budget) — Live context meter, SVG sparkline, workspace folder token scanner & custom pricing
- [`dsh-prompt-vault`](https://github.com/kiive357q/dsh-prompt-vault) — 16 curated SOP prompt templates, favorite pinning & usage runner
- [`dsh-env-doctor`](https://github.com/kiive357q/dsh-env-doctor) — Toolchain probe, localhost port scanner & zero-echo secret hygiene audit
- [`dsh-http-playground`](https://github.com/kiive357q/dsh-http-playground) — Built-in REST/OpenAI API tester with cURL generator & SSRF guard
- [`dsh-kanban-board`](https://github.com/kiive357q/dsh-kanban-board) — 4-column local Kanban board synced to agent system prompt
- [`dsh-focus-pomodoro`](https://github.com/kiive357q/dsh-focus-pomodoro) — Pomodoro timer with Web Audio soundscapes & agent turn-end chime
- [`dsh-nekojishi-vn`](https://github.com/kiive357q/dsh-nekojishi-vn) — Visual novel companion & universal custom VN pack studio
- [`win-ai-gateway`](https://github.com/kiive357q/win-ai-gateway) — 4-tier Windows NPU/iGPU/LAN GPU local AI gateway + DSH cockpit
- [`everything-zero-mcp`](https://github.com/kiive357q/everything-zero-mcp) — Zero-resident Windows Everything MCP + DSH bundle

## License

MIT © 2026 kiive357q

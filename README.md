# dsh-power-suite

[English](README.md) · [简体中文](README.zh-CN.md)

**A curated monorepo of 8 zero-bloat, offline-first developer & productivity plugins for DeepSeek Harness (`0.2.2-rc.5+`).**

Every plugin under `packages/` ships with:
- Native DSH `0.2.2-rc.5+` right-sidebar workbench + 28px conversation toolbar modal trigger
- Zero-token native slash commands
- Prebuilt standalone `.tgz` tarball attached to [GitHub Releases](https://github.com/kiive357q/dsh-power-suite/releases)
- Automated Node `node:test` verification suite & zero external runtime bloat

## Included Plugins (8 Total)

| Plugin | Version | Highlights | Slash Commands |
| --- | --- | --- | --- |
| [`dsh-sqlite-studio`](packages/dsh-sqlite-studio) | `0.1.0` | Zero-dependency Node 22 `node:sqlite` read-only SQLite explorer, table chips, safe SQL runner & Markdown table copy | `/sqlite-schema`, `/sql` |
| [`dsh-regex-cron-lab`](packages/dsh-regex-cron-lab) | `0.1.0` | Offline Regex debugger, deterministic UTC 5-field Cron next-runs evaluator, offline JWT decoder, Epoch/Base64 codec | `/cron`, `/regex`, `/jwt` |
| [`dsh-mermaid-studio`](packages/dsh-mermaid-studio) | `0.1.0` | Offline Mermaid syntax linter, zero-CDN pure-SVG flowchart & sequence diagram renderer, 6 curated templates | `/mermaid-check` |
| [`dsh-session-exporter`](packages/dsh-session-exporter) | `0.1.0` | Export active DSH sessions to Markdown (YAML frontmatter), dark/light standalone HTML, or JSON with auto secret redaction | `/export-dir` |
| [`dsh-changelog-gen`](packages/dsh-changelog-gen) | `0.1.0` | Conventional Commits parser, automatic Semver version bumper, and grouped Markdown / GitHub Release Notes generator | `/changelog`, `/next-version` |
| [`dsh-json-schema-lab`](packages/dsh-json-schema-lab) | `0.1.0` | Offline JSON formatter/key-sorter, safe JSONPath query engine, TypeScript interface & JSON Schema inferrer, YAML converter | `/json-fmt`, `/json-ts`, `/json-path` |
| [`dsh-webhook-inspector`](packages/dsh-webhook-inspector) | `0.1.0` | Local ephemeral HTTP webhook receiver (`/webhook-inbox/<channel>`), header redaction, HMAC-SHA256 verifier & cURL replay | `/webhook-url`, `/webhook-recent` |
| [`dsh-snippet-runner`](packages/dsh-snippet-runner) | `0.1.0` | Timeout-enforced Node VM JS sandbox scratchpad (no `fs`/`process`), console capture & persistent snippet library | `/eval-js`, `/snippets` |

## Quick Install

Download any `.tgz` package you want from [Releases](https://github.com/kiive357q/dsh-power-suite/releases) and add it via DSH Plugin Manager or CLI:

```bash
dsh plugin --profile desktop add ./dsh-sqlite-studio-0.1.0.tgz
dsh plugin --profile desktop add ./dsh-changelog-gen-0.1.0.tgz
dsh plugin --profile desktop add ./dsh-json-schema-lab-0.1.0.tgz
dsh plugin --profile desktop add ./dsh-webhook-inspector-0.1.0.tgz
```

## Build, Test & Pack All 8 Plugins

```bash
npm run build:all
npm run test:all
npm run pack:all
```

## License

MIT © 2026 kiive357q

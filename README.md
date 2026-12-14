# dsh-power-suite

[English](README.md) · [简体中文](README.zh-CN.md)

**A curated 55-in-1 monorepo of zero-bloat, offline-first developer, DevOps, AI & research plugins for DeepSeek Harness (`0.2.2-rc.5+`).**

Every plugin under `packages/` ships with:
- Native DSH `0.2.2-rc.5+` right-sidebar workbench + 28px conversation toolbar modal trigger
- Zero-token native slash commands
- Prebuilt standalone `.tgz` tarball attached to [GitHub Releases](https://github.com/kiive357q/dsh-power-suite/releases)
- Automated Node `node:test` verification suite & zero external runtime dependencies

## Included Plugins (55 Total)

| Plugin | Version | Highlights | Slash Commands |
| --- | --- | --- | --- |
| [`dsh-sqlite-studio`](packages/dsh-sqlite-studio) | `0.1.0` | Node 22 `node:sqlite` read-only SQLite explorer, table chips, safe SQL runner & Markdown copy | `/sqlite-schema`, `/sql` |
| [`dsh-regex-cron-lab`](packages/dsh-regex-cron-lab) | `0.1.0` | Offline Regex debugger, UTC 5-field Cron evaluator, JWT decoder, Epoch/Base64 codec | `/cron`, `/regex`, `/jwt` |
| [`dsh-mermaid-studio`](packages/dsh-mermaid-studio) | `0.1.0` | Offline Mermaid syntax linter, zero-CDN pure-SVG flowchart & sequence renderer, 6 templates | `/mermaid-check` |
| [`dsh-session-exporter`](packages/dsh-session-exporter) | `0.1.0` | Export active DSH sessions to Markdown (YAML frontmatter), dark/light HTML, or JSON with secret redaction | `/export-dir` |
| [`dsh-changelog-gen`](packages/dsh-changelog-gen) | `0.1.0` | Conventional Commits parser, automatic Semver bumper & grouped Markdown Release Notes generator | `/changelog`, `/next-version` |
| [`dsh-json-schema-lab`](packages/dsh-json-schema-lab) | `0.1.0` | Offline JSON formatter/sorter, safe JSONPath engine, TypeScript interface & JSON Schema inferrer, YAML converter | `/json-fmt`, `/json-ts`, `/json-path` |
| [`dsh-webhook-inspector`](packages/dsh-webhook-inspector) | `0.1.0` | Local HTTP webhook inbox (`/webhook-inbox/<channel>`), header redaction, HMAC-SHA256 verifier & cURL replay | `/webhook-url`, `/webhook-recent` |
| [`dsh-snippet-runner`](packages/dsh-snippet-runner) | `0.1.0` | Timeout-enforced Node VM JS sandbox scratchpad (no `fs`/`process`), console capture & snippet library | `/eval-js`, `/snippets` |
| [`dsh-crypto-codec-lab`](packages/dsh-crypto-codec-lab) | `0.1.0` | Offline SHA-256/512/HMAC, Base64/Base64URL/Hex/URL codec, UUID v4 & CSPRNG password generator with entropy meter | `/hash`, `/gen-secret`, `/b64` |
| [`dsh-log-tailer`](packages/dsh-log-tailer) | `0.1.0` | Fast O(1) tail-seek `.log`/`.jsonl` viewer with ERROR/WARN/INFO filtering, live 2s follow & secret redaction | `/tail-log` |
| [`dsh-markdown-preview`](packages/dsh-markdown-preview) | `0.1.0` | Zero-CDN XSS-safe Markdown previewer, automatic TOC outline extractor, stats & dark/light HTML export | `/md-toc`, `/md-stats` |
| [`dsh-health-monitor`](packages/dsh-health-monitor) | `0.1.0` | Concurrent local dev-service & AI endpoint HTTP health monitor with latency tracking & SSRF guard | `/probe`, `/services-health` |
| [`dsh-color-design-studio`](packages/dsh-color-design-studio) | `0.1.0` | Offline HEX/RGB/HSL converter, WCAG 2.1 AA/AAA contrast checker & 11-step CSS variable palette generator | `/contrast`, `/palette` |
| [`dsh-csv-table-lab`](packages/dsh-csv-table-lab) | `0.1.0` | RFC 4180 CSV/TSV table explorer with numeric column statistics (min/max/mean/sum) & Markdown/JSON export | `/csv-md`, `/csv-stats` |
| [`dsh-text-diff-lab`](packages/dsh-text-diff-lab) | `0.1.0` | Zero-Git offline LCS text & file diff comparator with similarity score & unified patch export | `/text-diff` |
| [`dsh-env-template-gen`](packages/dsh-env-template-gen) | `0.1.0` | Zero-leak `.env` structure auditor & safe typed `.env.example` template generator | `/gen-env-example`, `/env-keys` |
| [`dsh-bibtex-cite-lab`](packages/dsh-bibtex-cite-lab) | `0.1.0` | Offline BibTeX parser, duplicate-key/missing-field linter & APA / IEEE / GB/T 7714 citation formatter | `/bib-check`, `/bib-cite` |
| [`dsh-svg-icon-inspector`](packages/dsh-svg-icon-inspector) | `0.1.0` | Offline SVG XSS sanitizer, minifier, Data-URI encoder & React JSX component converter | `/svg-clean`, `/svg-jsx` |
| [`dsh-unit-num-converter`](packages/dsh-unit-num-converter) | `0.1.0` | BigInt DEC/HEX/BIN/OCT radix converter, SI/IEC bytes & local LLM VRAM + KV-cache estimator | `/radix`, `/vram` |
| [`dsh-toml-config-lab`](packages/dsh-toml-config-lab) | `0.1.0` | Zero-dependency TOML / INI <-> JSON bidirectional converter (`pyproject.toml`, `Cargo.toml`) | `/toml-json` |
| [`dsh-sql-formatter-lab`](packages/dsh-sql-formatter-lab) | `0.1.0` | Offline SQL pretty-formatter, minifier & destructive query safety linter (`DELETE/UPDATE` without `WHERE`) | `/sql-fmt`, `/sql-lint` |
| [`dsh-dockerfile-auditor`](packages/dsh-dockerfile-auditor) | `0.1.0` | Offline Dockerfile security & image-size static auditor (12 rules, 0–100 score, non-root & secret checks) | `/docker-audit` |
| [`dsh-chmod-cidr-lab`](packages/dsh-chmod-cidr-lab) | `0.1.0` | IPv4 CIDR subnet calculator (mask, range, hosts, IP membership) & interactive Unix `chmod` matrix | `/cidr`, `/chmod` |
| [`dsh-openapi-explorer`](packages/dsh-openapi-explorer) | `0.1.0` | Offline OpenAPI 3.x / Swagger 2.0 JSON endpoint browser & one-click `cURL`/`fetch()` snippet generator | `/openapi-list` |
| [`dsh-dep-license-audit`](packages/dsh-dep-license-audit) | `0.1.0` | Offline dependency & SPDX license risk auditor (`package.json`/`node_modules` & `pyproject.toml`) + Markdown SBOM | `/license-audit` |
| [`dsh-git-stats-heatmap`](packages/dsh-git-stats-heatmap) | `0.1.0` | Offline Git 12-week SVG contribution heatmap, weekday cadence & top contributors analytics | `/git-stats` |
| [`dsh-json-diff-patch`](packages/dsh-json-diff-patch) | `0.1.0` | Order-independent semantic JSON deep diff & RFC 6902 JSON Patch generator | `/json-diff` |
| [`dsh-unicode-i18n-lab`](packages/dsh-unicode-i18n-lab) | `0.1.0` | Unicode codepoint / BiDi Trojan-Source / invisible / homoglyph inspector & i18n JSON key/placeholder comparator | `/unicode-inspect`, `/i18n-diff` |
| [`dsh-mock-data-gen`](packages/dsh-mock-data-gen) | `0.1.0` | Deterministic seeded Mulberry32 mock dataset generator (`users`, `orders`, `events`, `products`) with JSON/CSV/SQL export | `/mock-json`, `/mock-csv`, `/mock-sql` |
| [`dsh-graphql-schema-lab`](packages/dsh-graphql-schema-lab) | `0.1.0` | Offline GraphQL SDL parser, unresolved-type linter & cycle-safe runnable query/mutation + `$variables` generator | `/gql-types` |
| [`dsh-xml-html-tree`](packages/dsh-xml-html-tree) | `0.1.0` | Offline XML/HTML well-formedness linter, pretty-printer, minifier, depth stats & XML-to-JSON tree converter | `/xml-fmt`, `/xml-stats` |
| [`dsh-semver-range-lab`](packages/dsh-semver-range-lab) | `0.1.0` | Offline SemVer 2.0.0 comparator, `^`/`~`/hyphen/`||` range evaluator, version sorter & bump previewer | `/semver-check`, `/semver-sort` |
| [`dsh-gitignore-studio`](packages/dsh-gitignore-studio) | `0.1.0` | Multi-stack `.gitignore` composer (`node`, `python`, `rust`, `go`, `docker`, `ai-ml`) & negation/globstar rule tester | `/gi-compose`, `/gi-test` |
| [`dsh-http-status-headers`](packages/dsh-http-status-headers) | `0.1.0` | Offline RFC HTTP status lookup, response security header auditor (0–100 grade) & CORS header builder | `/http-code`, `/cors-gen` |
| [`dsh-ascii-diagram-box`](packages/dsh-ascii-diagram-box) | `0.1.0` | CJK-aware Unicode/ASCII box banner, horizontal/vertical flow pipeline, directory path tree & box-table renderer | `/ascii-box`, `/ascii-flow` |
| [`dsh-time-zone-planner`](packages/dsh-time-zone-planner) | `0.1.0` | Offline IANA multi-timezone world clock, Unix epoch/ISO-8601 converter & 24h meeting overlap finder | `/tz`, `/tz-overlap` |
| [`dsh-yaml-k8s-linter`](packages/dsh-yaml-k8s-linter) | `0.1.0` | Offline YAML syntax/tab/duplicate-key linter & Kubernetes manifest hardening auditor (0–100 score) | `/k8s-audit` |
| [`dsh-url-query-studio`](packages/dsh-url-query-studio) | `0.1.0` | Offline RFC 3986 URL breakdown inspector, UTM/tracker stripper & IDN punycode/credential guard | `/url-parse`, `/url-clean` |
| [`dsh-makefile-task-runner`](packages/dsh-makefile-task-runner) | `0.1.0` | Read-only workspace task & script catalog for `package.json`, `Makefile`, `justfile` & `pyproject.toml` | `/tasks` |
| [`dsh-math-matrix-stats`](packages/dsh-math-matrix-stats) | `0.1.0` | Zero-`eval` scientific expression evaluator, descriptive stats (IQR/P95/P99) & matrix transpose/det analyzer | `/calc`, `/stats` |
| [`dsh-curl-code-converter`](packages/dsh-curl-code-converter) | `0.1.0` | Offline cURL parser & HTTP client snippet generator for JS `fetch()`, Python `httpx`, Go `net/http` & PowerShell | `/curl-fetch`, `/curl-py` |
| [`dsh-protobuf-schema-lab`](packages/dsh-protobuf-schema-lab) | `0.1.0` | Offline `.proto` parser, field-tag conflict/reserved-range linter, gRPC RPC browser & TypeScript interface emitter | `/proto-inspect` |
| [`dsh-ssl-pem-inspector`](packages/dsh-ssl-pem-inspector) | `0.1.0` | Offline X.509 TLS certificate & PEM public-key inspector (expiry countdown, SANs, SHA-256 & private-key guard) | `/cert-info` |
| [`dsh-docker-compose-auditor`](packages/dsh-docker-compose-auditor) | `0.1.0` | Offline `docker-compose.yml` topology map, host port-collision & circular `depends_on` detector + security auditor | `/compose-audit` |
| [`dsh-case-string-lab`](packages/dsh-case-string-lab) | `0.1.0` | Acronym-aware identifier case converter (`camel`/`Pascal`/`snake`/`kebab`/`SCREAMING`) & multiline sort/dedupe tool | `/case`, `/dedupe-lines` |
| [`dsh-base-datauri-codec`](packages/dsh-base-datauri-codec) | `0.1.0` | Offline `xxd`-style UTF-8 hex dump inspector, HTML entity codec & Data-URI encoder/decoder | `/hexdump`, `/html-esc` |
| [`dsh-cron-systemd-gen`](packages/dsh-cron-systemd-gen) | `0.1.0` | Hardened Linux `systemd` `.service`/`.timer` unit builder & Windows PowerShell `Register-ScheduledTask` generator | `/systemd-gen` |
| [`dsh-nginx-caddy-gen`](packages/dsh-nginx-caddy-gen) | `0.1.0` | Production Nginx & Caddy reverse-proxy generator with WebSocket, AI/LLM SSE unbuffered streaming & TLS headers | `/nginx-proxy`, `/caddy-proxy` |
| [`dsh-license-header-gen`](packages/dsh-license-header-gen) | `0.1.0` | Offline SPDX Open-Source `LICENSE` text & multi-language source-file header generator (7 licenses) | `/spdx` |
| [`dsh-prompt-eval-rubric`](packages/dsh-prompt-eval-rubric) | `0.1.0` | Deterministic zero-API LLM output evaluation rubric engine (JSON/regex/length/forbidden assertions) & Markdown scorecard | `/eval-output` |
| [`dsh-json-lines-studio`](packages/dsh-json-lines-studio) | `0.1.0` | Offline JSONL / NDJSON validator, LLM SFT chat dataset auditor (role stats & ~tokens) & JSON Array converter | `/jsonl-check`, `/jsonl-sample` |
| [`dsh-ssh-config-studio`](packages/dsh-ssh-config-studio) | `0.1.0` | Offline OpenSSH config security auditor (MITM/ForwardAgent/duplicate aliases) & keepalive SSH tunnel builder | `/ssh-audit`, `/ssh-tunnel` |
| [`dsh-github-actions-linter`](packages/dsh-github-actions-linter) | `0.1.0` | Offline GitHub Actions YAML supply-chain auditor (script injection, pwn-request, SHA pinning, permissions, timeouts) | `/gha-audit` |
| [`dsh-sql-ddl-erd`](packages/dsh-sql-ddl-erd) | `0.1.0` | Offline SQL `CREATE TABLE` DDL parser generating Mermaid `erDiagram` & nullable-aware TypeScript row DTOs | `/ddl-erd` |
| [`dsh-markdown-table-lab`](packages/dsh-markdown-table-lab) | `0.1.0` | CJK-aligned GFM Markdown table formatter, numeric column sorter & LaTeX `booktabs` / JSON exporter | `/md-table-fmt`, `/md-table-latex` |

## Quick Install

Download any `.tgz` package you want from [Releases](https://github.com/kiive357q/dsh-power-suite/releases) and add it via DSH Plugin Manager or CLI:

```bash
dsh plugin --profile desktop add ./dsh-sqlite-studio-0.1.0.tgz
dsh plugin --profile desktop add ./dsh-json-schema-lab-0.1.0.tgz
dsh plugin --profile desktop add ./dsh-log-tailer-0.1.0.tgz
```

## Build, Test & Pack All 55 Plugins

```bash
npm run build:all
npm run test:all
npm run pack:all
```

## License

MIT © 2026 kiive357q

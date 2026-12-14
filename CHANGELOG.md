# Changelog

## v1.1.0 (2026-12-14)
- Expanded `dsh-power-suite` from 50 to **55** prebuilt, tested DeepSeek Harness `0.2.2-rc.5+` plugins:
  - **`dsh-json-lines-studio@0.1.0`**: Offline JSONL / NDJSON validator, LLM SFT chat dataset auditor & JSON Array converter (`/jsonl-check`, `/jsonl-sample`).
  - **`dsh-ssh-config-studio@0.1.0`**: Offline OpenSSH config security auditor & keepalive SSH tunnel command builder (`/ssh-audit`, `/ssh-tunnel`).
  - **`dsh-github-actions-linter@0.1.0`**: Offline GitHub Actions YAML supply-chain & security auditor (`/gha-audit`).
  - **`dsh-sql-ddl-erd@0.1.0`**: Offline SQL `CREATE TABLE` DDL parser generating Mermaid `erDiagram` & TypeScript DTOs (`/ddl-erd`).
  - **`dsh-markdown-table-lab@0.1.0`**: CJK-aligned GFM Markdown table formatter, numeric sorter & academic LaTeX `booktabs` exporter (`/md-table-fmt`, `/md-table-latex`).

## v1.0.0 (2026-12-14) — 50-in-1 Major Milestone
- Reached **50** prebuilt, verified, zero-dependency DeepSeek Harness `0.2.2-rc.5+` plugins in `dsh-power-suite`:
  - **`dsh-case-string-lab@0.1.0`**: Acronym-aware identifier case converter & multiline trim/sort/dedupe tool (`/case`, `/dedupe-lines`).
  - **`dsh-base-datauri-codec@0.1.0`**: Offline `xxd`-style UTF-8 hex dump, HTML entity codec & Data-URI builder/inspector (`/hexdump`, `/html-esc`).
  - **`dsh-cron-systemd-gen@0.1.0`**: Hardened Linux `systemd` `.service`/`.timer` unit & Windows PowerShell `Register-ScheduledTask` generator (`/systemd-gen`).
  - **`dsh-nginx-caddy-gen@0.1.0`**: Production Nginx & Caddy reverse-proxy generator with WebSocket, AI/LLM SSE unbuffered streaming & TLS presets (`/nginx-proxy`, `/caddy-proxy`).
  - **`dsh-license-header-gen@0.1.0`**: Offline SPDX OSS `LICENSE` & multi-language source-file header generator (`/spdx`).
  - **`dsh-prompt-eval-rubric@0.1.0`**: Deterministic zero-API LLM output evaluation rubric engine & Markdown scorecard (`/eval-output`).

## v0.9.0 (2026-12-14)
- Expanded `dsh-power-suite` from 40 to **44** prebuilt, tested DeepSeek Harness `0.2.2-rc.5+` plugins:
  - **`dsh-curl-code-converter@0.1.0`**: Offline cURL parser & JS `fetch()` / Python `httpx` / Go `net/http` / PowerShell code generator (`/curl-fetch`, `/curl-py`).
  - **`dsh-protobuf-schema-lab@0.1.0`**: Offline `.proto` parser, field-tag conflict/reserved-range linter, gRPC service browser & TypeScript emitter (`/proto-inspect`).
  - **`dsh-ssl-pem-inspector@0.1.0`**: Offline X.509 TLS certificate & PEM public-key inspector with expiry countdown & private-key guard (`/cert-info`).
  - **`dsh-docker-compose-auditor@0.1.0`**: Offline `docker-compose.yml` topology visualizer, host port-collision & circular `depends_on` detector + security auditor (`/compose-audit`).

## v0.8.0 (2026-12-14)
- Expanded `dsh-power-suite` from 36 to **40** prebuilt, tested DeepSeek Harness `0.2.2-rc.5+` plugins:
  - **`dsh-yaml-k8s-linter@0.1.0`**: Offline YAML syntax/tab/duplicate-key linter & Kubernetes manifest hardening auditor (`/k8s-audit`).
  - **`dsh-url-query-studio@0.1.0`**: Offline RFC 3986 URL breakdown inspector, UTM/tracker stripper & IDN/credential guard (`/url-parse`, `/url-clean`).
  - **`dsh-makefile-task-runner@0.1.0`**: Read-only workspace task & script catalog for `package.json`, `Makefile`, `justfile` & `pyproject.toml` (`/tasks`).
  - **`dsh-math-matrix-stats@0.1.0`**: Zero-`eval` scientific expression evaluator, descriptive stats (IQR/P95/P99) & matrix transpose/det analyzer (`/calc`, `/stats`).

## v0.7.0 (2026-12-14)
- Expanded `dsh-power-suite` from 32 to **36** prebuilt, tested DeepSeek Harness `0.2.2-rc.5+` plugins:
  - **`dsh-gitignore-studio@0.1.0`**: Multi-stack `.gitignore` composer & negation/globstar rule matcher (`/gi-compose`, `/gi-test`).
  - **`dsh-http-status-headers@0.1.0`**: Offline RFC HTTP status lookup, response security header auditor & CORS builder (`/http-code`, `/cors-gen`).
  - **`dsh-ascii-diagram-box@0.1.0`**: CJK-aware Unicode/ASCII box banner, flow pipeline, path tree & box-table renderer (`/ascii-box`, `/ascii-flow`).
  - **`dsh-time-zone-planner@0.1.0`**: Offline IANA multi-timezone world clock, epoch/ISO converter & 24h overlap finder (`/tz`, `/tz-overlap`).

## v0.6.0 (2026-12-14)
- Expanded `dsh-power-suite` from 28 to **32** prebuilt, tested DeepSeek Harness `0.2.2-rc.5+` plugins:
  - **`dsh-mock-data-gen@0.1.0`**: Deterministic seeded Mulberry32 mock dataset generator with JSON, RFC 4180 CSV & SQL `INSERT` exports (`/mock-json`, `/mock-csv`, `/mock-sql`).
  - **`dsh-graphql-schema-lab@0.1.0`**: Offline GraphQL SDL parser, unresolved-type linter & cycle-safe query/mutation skeleton + `$variables` generator (`/gql-types`).
  - **`dsh-xml-html-tree@0.1.0`**: Offline XML/HTML well-formedness linter, pretty-printer, minifier & XML-to-JSON tree converter (`/xml-fmt`, `/xml-stats`).
  - **`dsh-semver-range-lab@0.1.0`**: Offline SemVer 2.0.0 comparator, `^`/`~`/hyphen/`||` range evaluator, version sorter & bump previewer (`/semver-check`, `/semver-sort`).

## v0.5.0 (2026-12-14)
- Expanded `dsh-power-suite` from 24 to **28** prebuilt, tested DeepSeek Harness `0.2.2-rc.5+` plugins:
  - **`dsh-dep-license-audit@0.1.0`**: Offline dependency & SPDX license risk auditor (`package.json`/`node_modules` & `pyproject.toml`) + Markdown SBOM export (`/license-audit`).
  - **`dsh-git-stats-heatmap@0.1.0`**: Offline Git 12-week SVG contribution heatmap, weekday cadence & top contributors analytics (`/git-stats`).
  - **`dsh-json-diff-patch@0.1.0`**: Order-independent semantic deep JSON diff & RFC 6902 JSON Patch generator (`/json-diff`).
  - **`dsh-unicode-i18n-lab@0.1.0`**: Offline Unicode codepoint / BiDi Trojan-Source / invisible-char / homoglyph inspector & i18n JSON locale comparator (`/unicode-inspect`, `/i18n-diff`).

## v0.4.0 (2026-12-14)
- Expanded `dsh-power-suite` from 20 to **24** prebuilt, tested DeepSeek Harness `0.2.2-rc.5+` plugins:
  - **`dsh-sql-formatter-lab@0.1.0`**: Offline SQL pretty-formatter, minifier, and destructive-query linter (`/sql-fmt`, `/sql-lint`).
  - **`dsh-dockerfile-auditor@0.1.0`**: Offline Dockerfile security & image-size static auditor with 12 rules and 0–100 grading (`/docker-audit`).
  - **`dsh-chmod-cidr-lab@0.1.0`**: IPv4 CIDR subnet calculator & interactive Unix `chmod` octal/symbolic matrix (`/cidr`, `/chmod`).
  - **`dsh-openapi-explorer@0.1.0`**: Offline OpenAPI 3.x / Swagger 2.0 JSON endpoint browser & cURL/fetch generator (`/openapi-list`).

## v0.3.0 (2026-12-14)
- Added 4 plugins (`dsh-bibtex-cite-lab`, `dsh-svg-icon-inspector`, `dsh-unit-num-converter`, `dsh-toml-config-lab`) bringing the suite to 20 plugins.

## v0.2.0 (2026-12-14)
- Added 4 plugins (`dsh-color-design-studio`, `dsh-csv-table-lab`, `dsh-text-diff-lab`, `dsh-env-template-gen`) bringing the suite to 16 plugins.

## v0.1.0 (2026-12-14)
- Initial release of `dsh-power-suite` monorepo containing **12** prebuilt, tested plugins.

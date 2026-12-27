# dsh-power-suite (v2.0.0 · 76-in-1)

[Host validation matrix and scope](HANDOFF.md) · DSH 0.2.2-rc.5 · Node 24.9+ for the CLI · `npm run host:matrix`

[English](README.md) · [简体中文](README.zh-CN.md) · [全景矩阵报告](MATRIX_REPORT.zh-CN.md) · [CATALOG.json](CATALOG.json)

**A consolidated 76-in-1 monorepo of zero-bloat, offline-first AI, security, DevOps, data engineering, web & scientific plugins for DeepSeek Harness (`>=0.2.2-rc.5 <0.3.0`).**

### v2.0.0 Architecture Highlights
- **76 Verified Plugins · 127 Zero-Token Slash Commands · 77 Local HTTP Endpoints**
- **6 Consolidated Domain Editions** (`ai-llm`, `security-auth`, `devops-cloud`, `data-sql-schema`, `web-api-net`, `code-science-productivity`) installable individually or by domain via `scripts/install-domain.mjs`
- **Shared Minified Build Kernel (`scripts/shared-build.mjs`)**: **0.97s** full 76-plugin build, **2.89s** parallel test verification, **16.5 KB** average minified JS bundle, **6.59 KB** average `.tgz` archive (**500.7 KB** total for all 76 tarballs!)
- **100% Zero Namespace Collisions**: Continuously audited by `npm run audit` (`scripts/audit-matrix.mjs`) across Cordis IDs, HTTP routes, slash commands, right-sidebar guide orders (`20..97`), modal overlay orders (`42..119`), and toolbar button orders (`4..81`).

## 6 Consolidated Domain Editions

| Edition ID | Plugins | Scope |
| --- | :---: | --- |
| `ai-llm` | **7** | Prompt rubric evaluation, TOON token compaction, RAG chunking, MCP validator, SFT JSONL auditor, VRAM estimator & session export |
| `security-auth` | **12** | AES-256-GCM dotenv sealer, X.509/PEM, CSP/SRI, OAuth 2.1 PKCE/OIDC, DNS SPF/DMARC/CAA, SSH config, SPDX SBOM & Trojan-Source BiDi guard |
| `devops-cloud` | **15** | Dockerfile, Docker Compose, Kubernetes YAML, GitHub Actions supply-chain, systemd/Task Scheduler, Nginx/Caddy SSE proxy, SRE backoff/SLA & Python `uv` deps |
| `data-sql-schema` | **14** | Node 22 SQLite studio, SQL formatter/linter, DDL-to-Mermaid ERD, Parquet/Arrow/$5-TB warehouse sizer, JSON Schema/Diff, Protobuf, GraphQL, Redis RESP & Mock data |
| `web-api-net` | **12** | OpenAPI explorer, Webhook inbox, HTTP security headers/CORS, URL/UTM cleaner, cURL codegen, HAR waterfall sanitizer, WCAG color palette, CSS `clamp()` & CLDR `Intl` |
| `code-science-productivity` | **16** | `tsconfig` auditor, AST cyclomatic complexity, VM JS sandbox, Git heatmap & workflow coach, Changelog/Semver, Mermaid/ASCII diagrams, Math/Matrix, LaTeX, BibTeX, Chemistry molar mass & DSH plugin scaffold generator |

## Complete 76-Plugin Matrix

| # | Plugin | Domain | Highlights | Slash Commands |
| :---: | --- | --- | --- | --- |
| 1 | [`dsh-sqlite-studio`](packages/dsh-sqlite-studio) | `data-sql-schema` | Node 22 `node:sqlite` read-only SQLite explorer & safe SQL runner | `/sqlite-schema`, `/sql` |
| 2 | [`dsh-regex-cron-lab`](packages/dsh-regex-cron-lab) | `data-sql-schema` | Offline Regex debugger, UTC 5-field Cron evaluator, JWT & Epoch codec | `/cron`, `/regex`, `/jwt` |
| 3 | [`dsh-mermaid-studio`](packages/dsh-mermaid-studio) | `code-science-productivity` | Offline Mermaid syntax linter & zero-CDN pure-SVG flowchart/sequence renderer | `/mermaid-check` |
| 4 | [`dsh-session-exporter`](packages/dsh-session-exporter) | `ai-llm` | Export active DSH sessions to Markdown, HTML, or JSON with secret redaction | `/export-dir` |
| 5 | [`dsh-changelog-gen`](packages/dsh-changelog-gen) | `code-science-productivity` | Conventional Commits parser, automatic Semver bumper & Release Notes builder | `/changelog`, `/next-version` |
| 6 | [`dsh-json-schema-lab`](packages/dsh-json-schema-lab) | `data-sql-schema` | JSON formatter/sorter, safe JSONPath, TypeScript & JSON Schema inferrer, YAML | `/json-fmt`, `/json-ts`, `/json-path` |
| 7 | [`dsh-webhook-inspector`](packages/dsh-webhook-inspector) | `web-api-net` | Local HTTP webhook inbox, HMAC-SHA256 signature verifier & cURL replay | `/webhook-url`, `/webhook-recent` |
| 8 | [`dsh-snippet-runner`](packages/dsh-snippet-runner) | `code-science-productivity` | Timeout-enforced isolated Node VM JS sandbox & persistent snippet shelf | `/eval-js`, `/snippets` |
| 9 | [`dsh-crypto-codec-lab`](packages/dsh-crypto-codec-lab) | `security-auth` | SHA-256/512/HMAC, Base64/Hex/URL codec, UUID v4 & CSPRNG password forge | `/hash`, `/gen-secret`, `/b64` |
| 10 | [`dsh-log-tailer`](packages/dsh-log-tailer) | `devops-cloud` | Fast O(1) tail-seek `.log`/`.jsonl` viewer with severity filter & secret redaction | `/tail-log` |
| 11 | [`dsh-markdown-preview`](packages/dsh-markdown-preview) | `web-api-net` | Zero-CDN XSS-safe Markdown previewer, TOC extractor & standalone HTML export | `/md-toc`, `/md-stats` |
| 12 | [`dsh-health-monitor`](packages/dsh-health-monitor) | `devops-cloud` | Concurrent local service & AI endpoint health probe with SSRF guard | `/probe`, `/services-health` |
| 13 | [`dsh-color-design-studio`](packages/dsh-color-design-studio) | `web-api-net` | HEX/RGB/HSL converter, WCAG 2.1 AA/AAA contrast checker & 11-step palette | `/contrast`, `/palette` |
| 14 | [`dsh-csv-table-lab`](packages/dsh-csv-table-lab) | `data-sql-schema` | RFC 4180 CSV/TSV table explorer with column stats & Markdown/JSON export | `/csv-md`, `/csv-stats` |
| 15 | [`dsh-text-diff-lab`](packages/dsh-text-diff-lab) | `code-science-productivity` | Zero-Git offline LCS text & file diff comparator with unified patch export | `/text-diff` |
| 16 | [`dsh-env-template-gen`](packages/dsh-env-template-gen) | `security-auth` | Zero-leak `.env` structure auditor & typed `.env.example` template generator | `/gen-env-example`, `/env-keys` |
| 17 | [`dsh-bibtex-cite-lab`](packages/dsh-bibtex-cite-lab) | `code-science-productivity` | BibTeX parser, field linter & APA / IEEE / GB/T 7714 citation formatter | `/bib-check`, `/bib-cite` |
| 18 | [`dsh-svg-icon-inspector`](packages/dsh-svg-icon-inspector) | `web-api-net` | SVG XSS sanitizer, minifier, Data-URI encoder & React JSX converter | `/svg-clean`, `/svg-jsx` |
| 19 | [`dsh-unit-num-converter`](packages/dsh-unit-num-converter) | `ai-llm` | BigInt radix converter, SI/IEC bytes & local LLM VRAM + KV-cache estimator | `/radix`, `/vram` |
| 20 | [`dsh-toml-config-lab`](packages/dsh-toml-config-lab) | `devops-cloud` | Zero-dependency TOML / INI <-> JSON converter (`pyproject.toml`, `Cargo.toml`) | `/toml-json` |
| 21 | [`dsh-sql-formatter-lab`](packages/dsh-sql-formatter-lab) | `data-sql-schema` | SQL pretty-formatter, minifier & destructive query safety linter | `/sql-fmt`, `/sql-lint` |
| 22 | [`dsh-dockerfile-auditor`](packages/dsh-dockerfile-auditor) | `devops-cloud` | Dockerfile security & image-size static auditor (0–100 score) | `/docker-audit` |
| 23 | [`dsh-chmod-cidr-lab`](packages/dsh-chmod-cidr-lab) | `security-auth` | IPv4 CIDR subnet calculator & interactive Unix `chmod` octal/symbolic matrix | `/cidr`, `/chmod` |
| 24 | [`dsh-openapi-explorer`](packages/dsh-openapi-explorer) | `web-api-net` | OpenAPI 3.x / Swagger 2.0 browser & `cURL`/`fetch()` snippet generator | `/openapi-list` |
| 25 | [`dsh-dep-license-audit`](packages/dsh-dep-license-audit) | `security-auth` | Dependency & SPDX license risk auditor + Markdown SBOM exporter | `/license-audit` |
| 26 | [`dsh-git-stats-heatmap`](packages/dsh-git-stats-heatmap) | `code-science-productivity` | Git 12-week SVG contribution heatmap & weekday cadence analytics | `/git-stats` |
| 27 | [`dsh-json-diff-patch`](packages/dsh-json-diff-patch) | `data-sql-schema` | Semantic deep JSON diff & RFC 6902 JSON Patch generator | `/json-diff` |
| 28 | [`dsh-unicode-i18n-lab`](packages/dsh-unicode-i18n-lab) | `security-auth` | Unicode BiDi Trojan-Source / invisible / homoglyph guard & i18n JSON comparator | `/unicode-inspect`, `/i18n-diff` |
| 29 | [`dsh-mock-data-gen`](packages/dsh-mock-data-gen) | `data-sql-schema` | Seeded Mulberry32 mock dataset generator with JSON, CSV & SQL `INSERT` export | `/mock-json`, `/mock-csv`, `/mock-sql` |
| 30 | [`dsh-graphql-schema-lab`](packages/dsh-graphql-schema-lab) | `data-sql-schema` | GraphQL SDL parser, type linter & cycle-safe query/mutation skeleton builder | `/gql-types` |
| 31 | [`dsh-xml-html-tree`](packages/dsh-xml-html-tree) | `data-sql-schema` | XML/HTML well-formedness linter, formatter & XML-to-JSON tree converter | `/xml-fmt`, `/xml-stats` |
| 32 | [`dsh-semver-range-lab`](packages/dsh-semver-range-lab) | `devops-cloud` | SemVer 2.0.0 comparator, `^`/`~`/hyphen/`||` range evaluator & sorter | `/semver-check`, `/semver-sort` |
| 33 | [`dsh-gitignore-studio`](packages/dsh-gitignore-studio) | `devops-cloud` | Multi-stack `.gitignore` composer & negation/globstar rule trace matcher | `/gi-compose`, `/gi-test` |
| 34 | [`dsh-http-status-headers`](packages/dsh-http-status-headers) | `web-api-net` | RFC HTTP status lookup, response security header auditor & CORS builder | `/http-code`, `/cors-gen` |
| 35 | [`dsh-ascii-diagram-box`](packages/dsh-ascii-diagram-box) | `code-science-productivity` | CJK-aware Unicode/ASCII box banner, flow pipeline, tree & box-table renderer | `/ascii-box`, `/ascii-flow` |
| 36 | [`dsh-time-zone-planner`](packages/dsh-time-zone-planner) | `code-science-productivity` | IANA multi-timezone world clock, epoch/ISO converter & 24h meeting planner | `/tz`, `/tz-overlap` |
| 37 | [`dsh-yaml-k8s-linter`](packages/dsh-yaml-k8s-linter) | `devops-cloud` | YAML syntax/duplicate-key linter & Kubernetes manifest hardening auditor | `/k8s-audit` |
| 38 | [`dsh-url-query-studio`](packages/dsh-url-query-studio) | `web-api-net` | RFC 3986 URL inspector, UTM/tracker stripper & punycode/credential guard | `/url-parse`, `/url-clean` |
| 39 | [`dsh-makefile-task-runner`](packages/dsh-makefile-task-runner) | `devops-cloud` | Read-only workspace task catalog (`package.json`, `Makefile`, `justfile`, `pyproject.toml`) | `/tasks` |
| 40 | [`dsh-math-matrix-stats`](packages/dsh-math-matrix-stats) | `code-science-productivity` | Zero-`eval` scientific expression evaluator, IQR/P95/P99 stats & matrix det | `/calc`, `/stats` |
| 41 | [`dsh-curl-code-converter`](packages/dsh-curl-code-converter) | `web-api-net` | cURL parser & JS `fetch()`, Python `httpx`, Go `net/http`, PowerShell codegen | `/curl-fetch`, `/curl-py` |
| 42 | [`dsh-protobuf-schema-lab`](packages/dsh-protobuf-schema-lab) | `data-sql-schema` | `.proto` parser, tag conflict/reserved-range linter, gRPC & TypeScript emitter | `/proto-inspect` |
| 43 | [`dsh-ssl-pem-inspector`](packages/dsh-ssl-pem-inspector) | `security-auth` | X.509 TLS certificate & PEM public-key inspector with private-key leak guard | `/cert-info` |
| 44 | [`dsh-docker-compose-auditor`](packages/dsh-docker-compose-auditor) | `devops-cloud` | `docker-compose.yml` topology map, port-collision, cycle & security auditor | `/compose-audit` |
| 45 | [`dsh-case-string-lab`](packages/dsh-case-string-lab) | `code-science-productivity` | Acronym-aware identifier case converter & multiline sort/dedupe workbench | `/case`, `/dedupe-lines` |
| 46 | [`dsh-base-datauri-codec`](packages/dsh-base-datauri-codec) | `web-api-net` | `xxd`-style UTF-8 hex dump, HTML entity codec & Data-URI encoder/decoder | `/hexdump`, `/html-esc` |
| 47 | [`dsh-cron-systemd-gen`](packages/dsh-cron-systemd-gen) | `devops-cloud` | Hardened Linux `systemd` `.service`/`.timer` & Windows `Register-ScheduledTask` builder | `/systemd-gen` |
| 48 | [`dsh-nginx-caddy-gen`](packages/dsh-nginx-caddy-gen) | `devops-cloud` | Production Nginx & Caddy reverse-proxy generator with AI SSE & WebSocket | `/nginx-proxy`, `/caddy-proxy` |
| 49 | [`dsh-license-header-gen`](packages/dsh-license-header-gen) | `security-auth` | SPDX OSS `LICENSE` text & multi-language source-file header generator | `/spdx` |
| 50 | [`dsh-prompt-eval-rubric`](packages/dsh-prompt-eval-rubric) | `ai-llm` | Deterministic zero-API LLM output evaluation rubric engine & scorecard | `/eval-output` |
| 51 | [`dsh-json-lines-studio`](packages/dsh-json-lines-studio) | `ai-llm` | JSONL/NDJSON validator, LLM SFT chat dataset auditor & JSON Array converter | `/jsonl-check`, `/jsonl-sample` |
| 52 | [`dsh-ssh-config-studio`](packages/dsh-ssh-config-studio) | `security-auth` | OpenSSH config security auditor (MITM/ForwardAgent) & SSH tunnel builder | `/ssh-audit`, `/ssh-tunnel` |
| 53 | [`dsh-github-actions-linter`](packages/dsh-github-actions-linter) | `devops-cloud` | GitHub Actions supply-chain & script-injection static auditor | `/gha-audit` |
| 54 | [`dsh-sql-ddl-erd`](packages/dsh-sql-ddl-erd) | `data-sql-schema` | SQL `CREATE TABLE` DDL to Mermaid `erDiagram` & TypeScript DTO converter | `/ddl-erd` |
| 55 | [`dsh-markdown-table-lab`](packages/dsh-markdown-table-lab) | `data-sql-schema` | CJK-aligned GFM table formatter, sorter & LaTeX `booktabs` exporter | `/md-table-fmt`, `/md-table-latex` |
| 56 | [`dsh-tsconfig-eslint-auditor`](packages/dsh-tsconfig-eslint-auditor) | `code-science-productivity` | JSONC `tsconfig.json` strictness & modern ESM `moduleResolution` auditor | `/ts-audit` |
| 57 | [`dsh-python-dep-auditor`](packages/dsh-python-dep-auditor) | `devops-cloud` | Python `requirements.txt` / `pyproject.toml` PEP 508 pinning & `uv` auditor | `/py-deps` |
| 58 | [`dsh-css-layout-clamp`](packages/dsh-css-layout-clamp) | `web-api-net` | Flexbox/Grid CSS + Tailwind generator & fluid `clamp()` viewport calculator | `/css-clamp`, `/px-rem` |
| 59 | [`dsh-git-workflow-coach`](packages/dsh-git-workflow-coach) | `code-science-productivity` | Branch slug generator, Conventional Commits 1.0.0 linter & PR checklist | `/branch-name`, `/commit-lint` |
| 60 | [`dsh-prompt-token-compactor`](packages/dsh-prompt-token-compactor) | `ai-llm` | TOON/TSV JSON array prompt token compactor & null-stripper | `/compact-json` |
| 61 | [`dsh-latex-formula-lab`](packages/dsh-latex-formula-lab) | `code-science-productivity` | LaTeX math delimiter, `\begin/\end` & `\left/\right` balance linter | `/latex-lint` |
| 62 | [`dsh-redis-resp-studio`](packages/dsh-redis-resp-studio) | `data-sql-schema` | Redis RESP2/RESP3 protocol codec, command safety linter & RAM sizer | `/redis-resp`, `/redis-mem` |
| 63 | [`dsh-csp-sri-builder`](packages/dsh-csp-sri-builder) | `security-auth` | Content-Security-Policy auditor & W3C Subresource Integrity hash generator | `/sri`, `/csp-audit` |
| 64 | [`dsh-oauth-pkce-oidclab`](packages/dsh-oauth-pkce-oidclab) | `security-auth` | OAuth 2.1 RFC 7636 PKCE S256 challenge generator & OIDC claims auditor | `/pkce`, `/oauth-url` |
| 65 | [`dsh-rag-chunking-lab`](packages/dsh-rag-chunking-lab) | `ai-llm` | RAG fixed/sentence/Markdown chunking & overlap simulator + JSONL export | `/rag-chunks` |
| 66 | [`dsh-mcp-config-validator`](packages/dsh-mcp-config-validator) | `ai-llm` | `mcpServers` config validator, secret guard & Windows `cmd /c npx` checker | `/mcp-lint` |
| 67 | [`dsh-network-port-atlas`](packages/dsh-network-port-atlas) | `devops-cloud` | AI/DB/DevOps port atlas (Ollama, vLLM, Qdrant, Postgres) & firewall builder | `/port-info`, `/fw-rule` |
| 68 | [`dsh-har-waterfall-analyzer`](packages/dsh-har-waterfall-analyzer) | `web-api-net` | `.har` network bottleneck analyzer & Cookie/Authorization privacy sanitizer | `/har-summary` |
| 69 | [`dsh-dotenv-crypto-seal`](packages/dsh-dotenv-crypto-seal) | `security-auth` | WebCrypto PBKDF2-SHA256 + AES-256-GCM authenticated config/secret sealer | `/seal-file`, `/unseal-file` |
| 70 | [`dsh-ast-complexity-scanner`](packages/dsh-ast-complexity-scanner) | `code-science-productivity` | Multi-language cyclomatic complexity, nesting depth & tech-debt scanner | `/code-health` |
| 71 | [`dsh-api-rate-backoff-sim`](packages/dsh-api-rate-backoff-sim) | `devops-cloud` | Exponential backoff + jitter simulator, token-bucket & SLA error-budget calc | `/sla`, `/backoff` |
| 72 | [`dsh-dns-spf-dmarc-lab`](packages/dsh-dns-spf-dmarc-lab) | `security-auth` | RFC 7208 SPF 10-lookup auditor, DMARC policy builder & CAA record composer | `/spf-check`, `/dmarc-gen` |
| 73 | [`dsh-parquet-arrow-sizer`](packages/dsh-parquet-arrow-sizer) | `data-sql-schema` | Apache Arrow RAM, Parquet Zstd/Snappy & `$5/TB` column-pruned cost estimator | `/storage-est`, `/warehouse-cost` |
| 74 | [`dsh-chem-molweight-calc`](packages/dsh-chem-molweight-calc) | `code-science-productivity` | IUPAC molar mass (nested/hydrate formulas), mass-% & buffer molarity calc | `/mol-mass`, `/molarity` |
| 75 | [`dsh-i18n-plural-cldr`](packages/dsh-i18n-plural-cldr) | `web-api-net` | 8-locale CLDR `Intl` matrix, 6-form PluralRules & ICU plural auditor | `/intl-fmt`, `/cldr-plural` |
| 76 | [`dsh-plugin-scaffold-gen`](packages/dsh-plugin-scaffold-gen) | `code-science-productivity` | DeepSeek Harness `>=0.2.2-rc.5 <0.3.0` Cordis + React plugin scaffold & manifest linter | `/dsh-init`, `/dsh-manifest-lint` |

## Install Single Plugin or Consolidated Domain Edition

```bash
# Single prebuilt tarball from GitHub Releases
dsh plugin --profile desktop add ./dsh-parquet-arrow-sizer-0.1.0.tgz

# Preview or install an entire Domain Edition (ai-llm | security-auth | devops-cloud | data-sql-schema | web-api-net | code-science-productivity)
npm run domain -- --list
npm run domain -- ai-llm --dry-run
```

## Build, Test, Audit & Pack All 76 Plugins

```bash
npm run build:all   # ~1.0s shared in-process minified esbuild
npm run test:all    # ~2.9s 8-worker parallel node:test verification
npm run audit       # zero-collision static matrix audit + CATALOG.json regeneration
npm run pack:all    # generates all 76 standalone .tgz archives
```

## License

MIT © 2026 kiive357q

# Changelog

## v2.0.0 (2026-12-14) — 76-in-1 Consolidated Architecture & Matrix Edition
- **21 New Offline-First DSH `0.2.2-rc.5+` Plugins (#56–#76)** bringing `dsh-power-suite` to **76 plugins** (`127` zero-token slash commands, `77` local HTTP endpoints):
  - **`dsh-tsconfig-eslint-auditor@0.1.0`**: JSONC-tolerant `tsconfig.json` strictness & ESM `moduleResolution` auditor (`/ts-audit`).
  - **`dsh-python-dep-auditor@0.1.0`**: `requirements.txt` & `pyproject.toml` PEP 508/503 pinning, supply-chain & `uv` migration auditor (`/py-deps`).
  - **`dsh-css-layout-clamp@0.1.0`**: Interactive Flexbox/Grid CSS + Tailwind generator & fluid `clamp()` typography calculator (`/css-clamp`, `/px-rem`).
  - **`dsh-git-workflow-coach@0.1.0`**: Git branch slug generator, Conventional Commits 1.0.0 linter & PR checklist builder (`/branch-name`, `/commit-lint`).
  - **`dsh-prompt-token-compactor@0.1.0`**: Schema-once TOON/TSV JSON array prompt compactor & null-stripper with exact token savings (`/compact-json`).
  - **`dsh-latex-formula-lab@0.1.0`**: LaTeX math delimiter, `\begin/\end` environment & `\left/\right` balance linter (`/latex-lint`).
  - **`dsh-redis-resp-studio@0.1.0`**: Redis RESP2/RESP3 wire-protocol codec, production safety linter & keyspace RAM estimator (`/redis-resp`, `/redis-mem`).
  - **`dsh-csp-sri-builder@0.1.0`**: Content-Security-Policy (CSP) auditor & W3C Subresource Integrity (`sha256`/`sha384`/`sha512`) generator (`/sri`, `/csp-audit`).
  - **`dsh-oauth-pkce-oidclab@0.1.0`**: OAuth 2.1 RFC 7636 PKCE S256 verifier/challenge generator, authorize URL builder & OIDC claims auditor (`/pkce`, `/oauth-url`).
  - **`dsh-rag-chunking-lab@0.1.0`**: RAG chunking & overlap simulator (fixed, sentence, Markdown heading splitters + JSONL export, `/rag-chunks`).
  - **`dsh-mcp-config-validator@0.1.0`**: `mcpServers` JSON validator, hardcoded-secret detector & Windows `cmd /c npx` compatibility checker (`/mcp-lint`).
  - **`dsh-network-port-atlas@0.1.0`**: Local AI/DB/DevOps port encyclopedia (Ollama, vLLM, Qdrant, Postgres, Redis) & cross-OS firewall rule builder (`/port-info`, `/fw-rule`).
  - **`dsh-har-waterfall-analyzer@0.1.0`**: HTTP Archive (`.har`) bottleneck analyzer & Cookie/Authorization/token sanitizer (`/har-summary`).
  - **`dsh-dotenv-crypto-seal@0.1.0`**: WebCrypto PBKDF2-SHA256 (210k iter) + AES-256-GCM authenticated config/secret sealer (`/seal-file`, `/unseal-file`).
  - **`dsh-ast-complexity-scanner@0.1.0`**: Multi-language (JS/TS/Python/Go/Rust) cyclomatic complexity, nesting depth & debt scanner (`/code-health`).
  - **`dsh-api-rate-backoff-sim@0.1.0`**: SRE exponential backoff + full/equal jitter simulator, token-bucket planner & SLA error-budget calculator (`/sla`, `/backoff`).
  - **`dsh-dns-spf-dmarc-lab@0.1.0`**: RFC 7208 SPF 10-lookup/`+all` auditor, DMARC TXT policy builder & CAA TLS record composer (`/spf-check`, `/dmarc-gen`).
  - **`dsh-parquet-arrow-sizer@0.1.0`**: Apache Arrow RAM, Parquet (`zstd`/`snappy`/`gzip`), CSV/JSONL & `$5/TB` column-pruned scan cost estimator (`/storage-est`, `/warehouse-cost`).
  - **`dsh-chem-molweight-calc@0.1.0`**: IUPAC molar mass (nested & hydrate formulas), elemental mass-% & lab buffer molarity/dilution workbench (`/mol-mass`, `/molarity`).
  - **`dsh-i18n-plural-cldr@0.1.0`**: 8-locale CLDR currency/compact formatter, 6-category `Intl.PluralRules` explorer & ICU plural completeness auditor (`/intl-fmt`, `/cldr-plural`).
  - **`dsh-plugin-scaffold-gen@0.1.0`**: DeepSeek Harness (`0.2.2-rc.5+`) Cordis + React `__ModuleLoader__` plugin scaffold generator & manifest validator (`/dsh-init`, `/dsh-manifest-lint`).
- **Monorepo Consolidation & Performance Optimizations**:
  - Unified all 76 plugin build pipelines into `scripts/shared-build.mjs` (in-process shared `esbuild` service + CSS/JS minification), cutting build script LOC by **70.5%** (`3,344 -> 988` lines), unpacked `lib/` footprint by **68.3%** (`4.06 MB -> 1.29 MB`), and packed `.tgz` average size to **6.59 KB** (`500.7 KB` across all 76 tarballs!).
  - Upgraded `scripts/suite.mjs` with bounded multi-core worker pools (`0.97s` full 76-plugin build, `2.89s` full 76-suite parallel test verification).
  - Added `scripts/audit-matrix.mjs` + `CATALOG.json` + `scripts/install-domain.mjs` organizing all 76 plugins into **6 Consolidated Domain Editions** (`ai-llm`, `security-auth`, `devops-cloud`, `data-sql-schema`, `web-api-net`, `code-science-productivity`) and enforcing **100% zero collisions** across Cordis IDs, HTTP routes, slash commands, and UI slot orders (resolved historical slot order overlap on `dsh-changelog-gen` & `dsh-json-schema-lab`).

## v1.1.0 (2026-12-14)
- Expanded `dsh-power-suite` from 50 to **55** prebuilt, tested DeepSeek Harness `0.2.2-rc.5+` plugins (`dsh-json-lines-studio`, `dsh-ssh-config-studio`, `dsh-github-actions-linter`, `dsh-sql-ddl-erd`, `dsh-markdown-table-lab`).

## v1.0.0 (2026-12-14) — 50-in-1 Major Milestone
- Reached **50** prebuilt, verified, zero-dependency DeepSeek Harness `0.2.2-rc.5+` plugins (`dsh-case-string-lab`, `dsh-base-datauri-codec`, `dsh-cron-systemd-gen`, `dsh-nginx-caddy-gen`, `dsh-license-header-gen`, `dsh-prompt-eval-rubric`).

## v0.1.0 – v0.9.0 (2026-12-14)
- Shipped plugins #1 through #44 across 9 incremental verified releases.

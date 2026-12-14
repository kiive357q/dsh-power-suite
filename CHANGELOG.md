# Changelog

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

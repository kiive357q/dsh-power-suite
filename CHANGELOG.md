# Changelog

## v0.3.0 (2026-12-14)
- Expanded `dsh-power-suite` from 16 to **20** prebuilt, tested DeepSeek Harness `0.2.2-rc.5+` plugins:
  - **`dsh-bibtex-cite-lab@0.1.0`**: Offline BibTeX parser, duplicate-key & missing-field linter, and APA / IEEE / GB/T 7714 citation formatter (`/bib-check`, `/bib-cite`).
  - **`dsh-svg-icon-inspector@0.1.0`**: Offline SVG XSS sanitizer, minifier, Data-URI encoder, and React JSX icon component converter (`/svg-clean`, `/svg-jsx`).
  - **`dsh-unit-num-converter@0.1.0`**: BigInt DEC/HEX/BIN/OCT radix converter, SI/IEC storage unit converter, and local LLM VRAM + KV-cache memory estimator (`/radix`, `/vram`).
  - **`dsh-toml-config-lab@0.1.0`**: Zero-dependency TOML / INI <-> JSON bidirectional converter for `pyproject.toml`, `Cargo.toml`, and `wrangler.toml` (`/toml-json`).

## v0.2.0 (2026-12-14)
- Added 4 plugins (`dsh-color-design-studio`, `dsh-csv-table-lab`, `dsh-text-diff-lab`, `dsh-env-template-gen`) bringing the suite to 16 plugins.

## v0.1.0 (2026-12-14)
- Initial release of `dsh-power-suite` monorepo containing **12** prebuilt, tested plugins.

# dsh-i18n-plural-cldr

Offline CLDR & `Intl` localization workbench for **DeepSeek Harness (`0.2.2-rc.5+`)**: compares currency, compact numbers, relative time, and cardinal/ordinal plural rules across 8+ global locales and audits ICU MessageFormat `{n, plural, ...}` completeness.

## Slash Commands
- `/intl-fmt <number> [currency=CNY]` — Compare currency, compact notation & plural category across 8 global locales.
- `/cldr-plural <locale> [samples=0,1,2,3,5,11,21,100]` — Inspect required CLDR plural categories & sample mappings.

## Local HTTP API
- `GET /cldr-intl-api/matrix?number=128500.5&currency=CNY`
- `GET /cldr-intl-api/plural?locale=ar-SA`

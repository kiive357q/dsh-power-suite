# dsh-unicode-i18n-lab

Offline Unicode codepoint / Trojan-Source / invisible-character inspector and i18n JSON locale key & placeholder comparator for DeepSeek Harness (`0.2.2-rc.5+`).

## Features
- **Unicode Security Inspector**: Per-codepoint `U+XXXX` hex, UTF-8 byte & UTF-16 unit lengths, BiDi Trojan-Source overrides, zero-width invisibles, Unicode Tag smuggling (`U+E0000`–`U+E007F`), and Latin+Cyrillic homoglyph lookalike warnings, plus one-click invisible/BiDi stripping.
- **i18n JSON Diff**: Flattens nested locale files, calculates translation coverage %, surfaces missing/extra/empty keys, validates `{var}` / `{{var}}` / `${var}` / `%s` placeholder parity, and copies missing key stubs.
- **Zero-token Slash Commands**: `/unicode-inspect <text>` and `/i18n-diff <base.json> <target.json>`.

## License
MIT © 2026 kiive357q

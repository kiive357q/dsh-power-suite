# dsh-prompt-token-compactor

Offline LLM context token compactor for DeepSeek Harness (`0.2.2-rc.5+`). Prunes null/empty fields and transforms repetitive JSON arrays of objects into schema-once TOON/TSV tabular notation, cutting prompt token usage by 40–65%.

## Zero-Token Slash Command
- `/compact-json <data.json>` — Compacts a local JSON file and reports exact token savings.

## License
MIT © 2026 kiive357q

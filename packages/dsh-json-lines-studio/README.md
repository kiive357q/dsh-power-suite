# dsh-json-lines-studio

Offline JSONL / NDJSON line-by-line validator, LLM SFT chat-dataset auditor (role distribution & approximate token counts), nested field extractor, and `JSONL <-> JSON Array` converter for DeepSeek Harness (`0.2.2-rc.5+`).

## Zero-Token Slash Commands
- `/jsonl-check <dataset.jsonl>` — Validates every line, reports malformed line numbers, top keys, and SFT chat role statistics.
- `/jsonl-sample <dataset.jsonl> [n=3]` — Pretty-prints the first N records locally.

## License
MIT © 2026 kiive357q

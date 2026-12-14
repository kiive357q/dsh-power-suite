# dsh-prompt-eval-rubric

Offline deterministic LLM prompt and output evaluation workbench for DeepSeek Harness (`0.2.2-rc.5+`). Scores candidate responses against weighted assertions (`contains`, `not_contains`, `regex`, `valid_json`, `json_keys`, `max_chars`, `min_chars`, `max_words`, `has_code_block`) and exports a Markdown scorecard with zero API calls.

## Zero-Token Slash Command
- `/eval-output <rubric.json> <output.txt>` — Evaluates a candidate output file against a rubric JSON file.

## License
MIT © 2026 kiive357q

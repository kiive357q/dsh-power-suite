# dsh-gitignore-studio

Offline multi-stack `.gitignore` composer (`node`, `python`, `rust`, `go`, `docker`, `ai-ml`, `macos`, `windows`, `ide`) with deduplication and gitignore rule matcher (supporting negation `!`, directory-only `/`, anchored `/`, and `**` globstars) for DeepSeek Harness (`0.2.2-rc.5+`).

## Zero-Token Slash Commands
- `/gi-compose <preset1,preset2,...>` — Generates a deduplicated `.gitignore`.
- `/gi-test <pattern-or-gitignore-file> <path>` — Tests whether a path is ignored and shows the winning rule line.

## License
MIT © 2026 kiive357q

# dsh-tsconfig-eslint-auditor

Offline JSONC-tolerant `tsconfig.json` strictness and ESM hygiene auditor for DeepSeek Harness (`0.2.2-rc.5+`). Strips single/multiline comments and trailing commas, checks strictness/target/moduleResolution best practices, and generates a copy-ready `compilerOptions` patch.

## Zero-Token Slash Command
- `/ts-audit [tsconfig.json]` — Audits a local `tsconfig.json` offline and reports a 0–100 score.

## License
MIT © 2026 kiive357q

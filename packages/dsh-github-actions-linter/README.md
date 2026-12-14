# dsh-github-actions-linter

Offline GitHub Actions workflow YAML supply-chain and security auditor for DeepSeek Harness (`0.2.2-rc.5+`). Detects untrusted `${{ github.event.* }}` script injection, `pull_request_target` pwn-request checkouts, `permissions: write-all`, unpinned action tags, missing `timeout-minutes`, and deprecated workflow commands.

## Zero-Token Slash Command
- `/gha-audit <workflow.yml>` — Audits a local workflow file and outputs a 0–100 security grade.

## License
MIT © 2026 kiive357q

# dsh-python-dep-auditor

Consolidated offline Python `requirements.txt` and `pyproject.toml` dependency auditor for DeepSeek Harness (`0.2.2-rc.5+`). Detects PEP 503 normalized duplicate packages (`foo_bar` vs `foo-bar`), unpinned dependencies, `--extra-index-url` dependency-confusion risks, `--trusted-host` TLS bypasses, and generates `uv add` migration commands.

## Zero-Token Slash Command
- `/py-deps <requirements.txt|pyproject.toml>` — Audits Python dependency hygiene locally.

## License
MIT © 2026 kiive357q

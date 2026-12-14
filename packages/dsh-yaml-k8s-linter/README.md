# dsh-yaml-k8s-linter

Offline YAML syntax/tab/duplicate-key linter and Kubernetes manifest security & reliability hardening auditor (0–100 score + `A`–`F` grade) for DeepSeek Harness (`0.2.2-rc.5+`).

## Checks
- **YAML Syntax**: Tab indentation (`YAML_TAB_INDENT`), duplicate sibling mapping keys (`YAML_DUP_KEY`), multi-document `---` parsing.
- **Kubernetes Hardening**: `:latest` or untagged images, missing `resources.requests`/`limits`, `privileged: true`, `hostNetwork`/`hostPID`, missing `runAsNonRoot` / `readOnlyRootFilesystem`, missing `readinessProbe`/`livenessProbe`, plaintext secret env vars.
- **Zero-token Slash Command**: `/k8s-audit <manifest.yaml>`.

## License
MIT © 2026 kiive357q

# dsh-dockerfile-auditor

Offline Dockerfile security & image-size best-practice static auditor for DeepSeek Harness (`0.2.2-rc.5+`).

- 12 deterministic rules covering pinned tags, non-root `USER`, secret `ENV`/`ARG` leaks, remote pipe-to-shell, `HEALTHCHECK`, and layer size
- Zero-token slash command: `/docker-audit [path-to-Dockerfile]`

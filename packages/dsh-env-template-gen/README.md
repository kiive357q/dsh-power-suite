# dsh-env-template-gen

Zero-leak `.env` structure auditor & safe `.env.example` template generator for DeepSeek Harness (`0.2.2-rc.5+`).

- Flags duplicate and empty keys, masks credentials with typed placeholders, and never echoes raw secrets
- Zero-token slash commands: `/gen-env-example [dir]`, `/env-keys [dir]`

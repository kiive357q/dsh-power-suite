# dsh-snippet-runner

Isolated Node VM JavaScript scratchpad & reusable snippet runner for DeepSeek Harness (`0.2.2-rc.5+`).

- Strict timeout enforcement (default 1.2s), console capture, and no `process`/`require`/`fs` exposure
- Built-in utility snippets + persistent user snippet library
- Zero-token slash commands: `/eval-js <expr>`, `/snippets`

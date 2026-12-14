# dsh-semver-range-lab

Offline zero-dependency SemVer 2.0.0 parser, comparator, `^`/`~`/hyphen/`||`/wildcard range evaluator, version sorter, and bump previewer for DeepSeek Harness (`0.2.2-rc.5+`).

## Features
- Accurate SemVer 2.0.0 prerelease precedence and npm-style range matching (`>=0.2.2-rc.5 <0.3.0`, `^`, `~`, `a - b`, `||`, `1.x`).
- Evaluates candidate lists, identifies `maxSatisfying`, and computes next patch/minor/major bumps.
- Zero-token slash commands: `/semver-check <ver> <range>` and `/semver-sort <v1> <v2> ...`.

## License
MIT © 2026 kiive357q

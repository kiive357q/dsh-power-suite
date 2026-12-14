# dsh-sqlite-studio

[English](README.md) · [简体中文](README.zh-CN.md)

**Zero-Dependency Local SQLite Explorer, Schema Inspector & Safe Read-Only SQL Runner for DeepSeek Harness (`0.2.2-rc.5+`).**

Powered by Node 22's built-in `node:sqlite` (`DatabaseSync`)—no native compilation, no `better-sqlite3`, zero runtime dependencies.

## Features

- **Strict Read-Only Protection**: Opens databases with `{ readOnly: true }`, validates SQLite extensions, blocks multi-statement queries and mutating keywords (`INSERT/UPDATE/DELETE/DROP/ALTER/VACUUM`), and caps returned rows.
- **Right-Sidebar SQLite Studio & 28px Toolbar Modal**: Click any table chip to preview top rows, run custom `SELECT` / `WITH` / `PRAGMA` / `EXPLAIN` queries, see execution latency, and copy results as a clean **Markdown Table**.
- **Zero-Token Native Slash Commands**:
  - `/sqlite-schema <db-path>` — inspect tables, row counts, and columns
  - `/sql <db-path> :: <SELECT ...>` — run a read-only SQL query and render a Markdown table right in chat

## Install

Download `dsh-sqlite-studio-0.1.0.tgz` from [Releases](https://github.com/kiive357q/dsh-sqlite-studio/releases):

```bash
dsh plugin --profile desktop add ./dsh-sqlite-studio-0.1.0.tgz
```

## License

MIT © 2026 kiive357q

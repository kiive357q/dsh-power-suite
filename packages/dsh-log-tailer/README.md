# dsh-log-tailer

Fast O(1) tail-seek local log & JSONL viewer for DeepSeek Harness (`0.2.2-rc.5+`).

- Reads only the trailing 256KB window so gigabyte logs open instantaneously
- Highlights `ERROR`, `WARN`, `INFO`, and `DEBUG` across plain text and JSONL logs with automatic secret redaction
- Zero-token slash command: `/tail-log <file-path> [lines] [level]`

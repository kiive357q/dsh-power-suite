# dsh-redis-resp-studio

Offline Redis RESP wire-protocol encoder, production command safety linter (`KEYS *`, `FLUSHALL`, immortal `SET` without TTL, multi-key `DEL` vs `UNLINK`), and 64-bit jemalloc keyspace RAM estimator for DeepSeek Harness (`0.2.2-rc.5+`).

## Zero-Token Slash Commands
- `/redis-resp <command>` — Encodes a Redis command into RESP frames and checks safety rules.
- `/redis-mem <type> <keyCount> [avgValBytes]` — Estimates total Redis RAM usage.

## License
MIT © 2026 kiive357q

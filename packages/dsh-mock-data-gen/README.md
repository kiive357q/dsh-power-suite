# dsh-mock-data-gen

Deterministic seeded offline mock dataset generator (`users`, `orders`, `events`, `products`) with JSON, RFC 4180 CSV, and SQL `INSERT` exports for DeepSeek Harness (`0.2.2-rc.5+`).

## Features
- Reproducible Mulberry32 PRNG seeds so test fixtures stay identical across runs.
- Instant JSON, RFC 4180 CSV, and SQL `INSERT INTO` formatting.
- Zero-token slash commands: `/mock-json`, `/mock-csv`, `/mock-sql`.

## License
MIT © 2026 kiive357q

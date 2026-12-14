# dsh-dotenv-crypto-seal

Offline WebCrypto PBKDF2-SHA-256 (`210,000` iterations) + AES-256-GCM authenticated configuration sealer for safe encrypted team handoffs in DeepSeek Harness (`0.2.2-rc.5+`).

## Zero-Echo Slash Commands
- `/seal-file <input> <output.seal> <passphrase>` — Encrypts a local file into an authenticated `dsh-seal:v1` envelope.
- `/unseal-file <input.seal> <output> <passphrase>` — Decrypts directly to disk without echoing contents into chat.

## License
MIT © 2026 kiive357q

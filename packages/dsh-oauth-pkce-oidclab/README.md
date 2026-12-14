# dsh-oauth-pkce-oidclab

Offline RFC 7636 OAuth 2.1 PKCE `S256` `code_verifier` / `code_challenge`, `state`, and `nonce` CSPRNG generator plus OIDC authorization URL builder for DeepSeek Harness (`0.2.2-rc.5+`).

## Zero-Token Slash Commands
- `/pkce` — Generates CSPRNG `code_verifier`, `S256` `code_challenge`, `state`, and `nonce`.
- `/oauth-url <authorizeEndpoint> <clientId> <redirectUri> [scopes]` — Builds a complete OAuth 2.1 + PKCE authorization URL.

## License
MIT © 2026 kiive357q

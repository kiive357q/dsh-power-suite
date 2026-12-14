# dsh-webhook-inspector

Local ephemeral HTTP webhook receiver, payload/header inspector, HMAC-SHA256 signature verifier, and cURL replay generator built into DeepSeek Harness (`0.2.2-rc.5+`).

- Captures incoming HTTP requests on `/webhook-inbox/<channel>` with automatic redaction of `Authorization` and `Cookie` headers
- Built-in timing-safe HMAC-SHA256 signature verifier & one-click cURL replay generator
- Zero-token slash commands: `/webhook-url [channel]`, `/webhook-recent [channel]`

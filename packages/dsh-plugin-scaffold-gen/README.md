# dsh-plugin-scaffold-gen

Offline **DeepSeek Harness (`0.2.2-rc.5+`)** plugin scaffold generator & `package.json` manifest auditor: produces production-ready Cordis + Node ESM + Browser `window.__ModuleLoader__` React plugin blueprints and checks manifest compliance.

## Slash Commands
- `/dsh-init <plugin-slug> [slash-cmd]` — Generate a full DSH `0.2.2-rc.5+` plugin blueprint (`package.json`, `cordis.patch.yml`, `esbuild` script, `src/index.mjs`, `src/client.jsx`).
- `/dsh-manifest-lint <packageJson>` — Validate a DSH plugin `package.json` manifest for required `exports`, `dsh.bundle.patch`, `dsh.client.inject`, and `engines.dsh`.

## Local HTTP API
- `GET /dsh-scaffold-api/generate?slug=my-widget&cmd=my-widget`

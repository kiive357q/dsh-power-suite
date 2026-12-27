# DSH host validation

## Reproduce

Use a trusted checkout, Node 24.9+ (the CLI requires more than the suite's Node 22 floor), npm and Git. Install test dependencies separately. The browser option uses an existing Edge on Windows or Chrome elsewhere, with a new headless profile.

```sh
npm ci --prefix host --ignore-scripts --no-audit --no-fund
npm run host:matrix
npm run host:matrix -- --browser
```

The first command needs registry access. Run either matrix command from the repository root with npm. A nonzero exit fails CI. Retain .cache/validation/matrix.json and matrix.md as private CI artifacts. JSON contains timings in ms, machine class, candidate eligibility, per-package hashes, missing registrations and the failing phase. A dash or null means no result. The CLI and browser paths have been exercised on Windows only. Generated build timestamps change archive hashes between runs.

## Version selection

The [official package](https://registry.npmjs.org/@deepseek-ai%2fdsh) points to [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness). At the validation snapshot the registry had no stable release. Only 0.2.2-rc.5 matched the suite range `>=0.2.2-rc.5 <0.3.0` under [npm prerelease rules](https://github.com/npm/node-semver#prerelease-tags). A prerelease needs a comparator with its own major/minor/patch tuple. Do not enable includePrerelease or install a floating tag.

| Candidate | Eligibility | Runtime |
|---|---|---|
| 0.2.1-rc.2 | below floor | skipped |
| 0.2.2-rc.5 | eligible | tested |
| 0.2.3-alpha.4 | different tuple | skipped |
| 0.3.0-rc.5 (latest) | different tuple | skipped |
| 0.4.0-alpha.3 / 0.4.0-rc.1 (alpha / next) | above range | skipped |

Refresh with `npm view @deepseek-ai/dsh versions dist-tags repository --json`. Review and pin the CLI, webserver, commands and Cordis together before testing another version. Registration probes use version-specific route maps.

## Windows baseline

2026-12-27 UTC, Windows x64 build 26200, 20 logical CPUs, 32 GiB, Node 24.15.0. One local batch with warm dependencies. Timings are observations, not thresholds.

| Layer | Evidence | ms |
|---|---|---:|
| Regression | semver boundaries, unsafe name and unexpected archive member rejected | 86 |
| CLI preflight | isolated CLI version | 507 |
| Build | 76 rebuilt from source | 577 |
| Direct | 76 existing node:test suites | 2386 |
| Audit | catalog matched, no collisions or manifest errors | 374 |
| Pack | 76 local archives | 7273 |
| Archive | bounded decompression, allowlist, metadata and byte comparisons | 242 |
| Install | official dsh plugin --profile matrix add, 76 packages offline, installed bytes checked | 2916 |
| Services | 76 installed server modules, 127 command names, 77 routes, SLA command and HTTP probes | 912 |
| Browser | installed SLA client in Edge, 99.95 to 99.9 changed 500 to 1000 per million | 2896 |

The original SLA HTTP route worked while both commands were absent. DSH rejected string input hints. The fix wraps 119 nonempty hints and removes one empty hint. The runner executes /sla with valid and invalid input and checks command lifecycle events, HTTP 200/400/404 and no-store. A 403 checks the test listener guard only.

## Boundaries and next steps

The runner uses a temporary synthetic profile, an environment allowlist, a loopback ephemeral port, offline package installation with lifecycle scripts disabled, stage timeouts and cleanup. It executes trusted repository code. Use an isolated CI worker with egress denied for stronger containment. A process kill may leave temporary files. Never point this at a personal profile or unreviewed package.

The runner mounts installed modules in official Cordis with real DSH command and web services and an in-memory session. CLI installation uses an empty profile manifest. Full profile autostart, desktop patch application, model sessions and unprobed command/route behavior remain unverified. Edge renders one installed React component with a fixture loader and slots. The other 75 UIs and full desktop placement remain open. Next, test profile boot in a disposable offline desktop and add representative workflows per domain. No model or account is required for this matrix.

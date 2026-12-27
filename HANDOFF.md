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

## Stage 1 Windows baseline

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

## Stage 1 boundaries

The runner uses a temporary synthetic profile, an environment allowlist, a loopback ephemeral port, offline package installation with lifecycle scripts disabled, stage timeouts and cleanup. It executes trusted repository code. Use an isolated CI worker with egress denied for stronger containment. A process kill may leave temporary files. Never point this at a personal profile or unreviewed package.

The runner mounts installed modules in official Cordis with real DSH command and web services and an in-memory session. CLI installation uses an empty profile manifest. Full profile autostart, desktop patch application, model sessions and unprobed command/route behavior remain unverified. Edge renders one installed React component with a fixture loader and slots. Stage 2 below extends component coverage. Full desktop placement remains open. No model or account is required for this matrix.

## Stage 2 • offline Edge interaction matrix

Run `npm run host:matrix -- --browser` after the pinned installation above. Without the flag, browser results remain untested. See host/interactions.mjs for the inputs, actions, expected outputs and request contracts. The fixture reads the actual installed client bundles using a React module loader and synthetic sidebar, toolbar and overlay slots. Each panel gets a fresh offline browser context. No real session, user files, model, service or clipboard permission is needed.

Windows x64, Node 24.15.0, Edge 159.0.4402.78, DSH 0.2.2-rc.5, 2026-12-27 UTC. The final run passed all four harness tests, all 76 package suites, audit and archive checks, 76 official CLI installs and service loads, 127 command and 77 route registrations and the existing SLA runtime probes. The browser stage took 17.50 s. All 76 panels mounted, opened through their toolbar buttons and closed via the modal. No skipped panels, failed checks, page exceptions or console errors. No matching test processes or temporary profiles remained after the run.

| Domain | Local UI | Offline error | Example assertion |
|---|---:|---:|---|
| ai-llm | 7 | 0 | Invalid JSON reduces rubric score to 40% |
| security-auth | 8 | 4 | A /26 network ends at .63 |
| devops-cloud | 12 | 3 | Privileged Compose service triggers the privilege warning |
| data-sql-schema | 13 | 1 | SQL keywords become uppercase |
| web-api-net | 12 | 0 | Black and white yield 21:1 contrast |
| code-science-productivity | 14 | 2 | Water yields approximately 18.015 g/mol |
| Total | 66 | 10 | One focused scenario per plugin |

Local includes client-side validation and presentation changes. The expected visible output must be absent before the action and present afterwards. Ten panels check rejection handling only. Changelog, dependency licenses, environment templates, Git stats, health monitoring, log tailing, task discovery, SQLite, PEM and crypto codecs receive a synthetic negative response on the expected method and route. Their backend success paths remain unverified. Other declared requests receive a generic offline response. Unexpected origins or routes fail the test.

The JSON browser summary separates local and offline-error assertions, failures, skipped rows and errors. Each row contains timings and interception counts. The Markdown table reports mount, modal and scenario separately. A failure, missing result or browser error fails CI. No screenshots or raw page contents are needed. Full DSH desktop startup, layout integration, simultaneous multi-plugin UI behavior and complete feature coverage remain outside this fixture.

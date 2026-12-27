import assert from 'node:assert/strict';

// Ordered UI actions and expected visible output. Never grant clipboard or filesystem access.
const text = 'textarea',
  input = 'input',
  offline = /Fixture refused request/;
export const requests = {
  'changelog-gen': 'GET /changelog-api/generate',
  'dep-license-audit': 'GET /license-audit-api/audit',
  'env-template-gen': 'GET /env-template-api/inspect',
  'git-stats-heatmap': 'GET /git-stats-api/stats',
  'health-monitor': 'POST /health-monitor-api/targets',
  'log-tailer': 'GET /log-tailer-api/tail',
  'makefile-task-runner': 'GET /tasks-api/discover',
  'sqlite-studio': 'GET /sqlite-studio-api/schema',
  'ssl-pem-inspector': 'POST /ssl-pem-api/inspect',
  'crypto-codec-lab': 'POST /crypto-lab-api/codec',
};
export const cases = {
  'changelog-gen': [offline, 'Refresh'],
  'dep-license-audit': [offline, [input, 'fixture'], 'Scan'],
  'env-template-gen': [offline, [input, 'fixture.env'], 'Scan'],
  'git-stats-heatmap': [offline, 'Refresh'],
  'health-monitor': [
    offline,
    [input, 'https://fixture.invalid/status', 1],
    'Add',
  ],
  'log-tailer': [
    offline,
    ['input:not([type=checkbox])', 'fixture.log'],
    'Tail',
  ],
  'makefile-task-runner': [offline, [input, 'fixture'], 'Scan'],
  'snippet-runner': [/Enter a snippet title/, 'Save'],
  'sqlite-studio': [offline, [input, 'fixture.db'], 'Open'],
  'ssl-pem-inspector': [offline, [text, 'synthetic'], 'Decode PEM'],
  'webhook-inspector': [/webhook-inbox\/river7/, [input, 'river7']],
  'api-rate-backoff-sim': [/1000\/1M req/, ['input[type=text]', '99.9']],
  'ascii-diagram-box': [/Oak.*→.*Elm|Oak.*─.*Elm/s, [text, 'Oak -> Elm']],
  'ast-complexity-scanner': [/SLOC\s*1\b/, [text, 'const n = 1;']],
  'base-datauri-codec': [/41\s*42\s*43/, [text, 'ABC']],
  'bibtex-cite-lab': [
    /Lighthouse/i,
    [
      text,
      '@article{oak, author={Reed, Alan}, title={Lighthouse}, year={2023}, journal={Test}}',
    ],
  ],
  'case-string-lab': [/river_stone/, [input, 'RiverStone']],
  'chem-molweight-calc': [/18\.01\d* g\/mol/, [input, 'H2O']],
  'chmod-cidr-lab': [/10\.0\.0\.63/, [input, '10.0.0.0/26']],
  'color-design-studio': [
    /21(?:\.00?)?\s*:\s*1/,
    ['input.cds-input', '#ffffff'],
    ['input.cds-input', '#000000', 1],
  ],
  'cron-systemd-gen': [
    /WorkingDirectory=\/srv\/river/,
    [input, '/srv/river', 1],
  ],
  'crypto-codec-lab': [offline, 'Codecs', 'B64 Enc'],
  'csp-sri-builder': [/sha256-ungWv48Bz/, 'SRI Hash', [text, 'abc']],
  'css-layout-clamp': [/repeat\(auto-fit/, 'Grid / Flex'],
  'csv-table-lab': [
    /Lighthouse/,
    'Source',
    [text, 'id,name\n1,Lighthouse'],
    /^Table/,
  ],
  'curl-code-converter': [/httpx\./, 'Python httpx'],
  'dns-spf-dmarc-lab': [
    /mailto:alerts@fixture.invalid/,
    [input, 'alerts@fixture.invalid', 2],
  ],
  'docker-compose-auditor': [
    /COMPOSE_PRIVILEGED/,
    [text, 'services:\n  oak:\n    image: oak:1\n    privileged: true'],
  ],
  'dockerfile-auditor': [/DF002|Avoid mutable/, [text, 'FROM oak:latest']],
  'dotenv-crypto-seal': [/passphrase|8 characters/i, 'Seal'],
  'git-workflow-coach': [/river-stone/, [input, 'River Stone', 1]],
  'github-actions-linter': [
    /GHA_WRITE_ALL/,
    [text, 'name: fixture\npermissions: write-all\njobs: {}'],
  ],
  'gitignore-studio': [/target\//, 'rust'],
  'graphql-schema-lab': [
    /query:\s*river/,
    [text, 'type Query {\n  river: String\n}'],
  ],
  'har-waterfall-analyzer': [
    /river\.invalid/,
    [
      text,
      JSON.stringify({
        log: {
          entries: [
            {
              startedDateTime: '2025-01-01T00:00:00Z',
              time: 23,
              request: { method: 'GET', url: 'https://river.invalid/fall' },
              response: { status: 200, content: { size: 5 } },
            },
          ],
        },
      }),
    ],
  ],
  'http-status-headers': [
    /CORS\s+418\s+I'm a teapot\s+RFC 2324 Easter egg status\.$/i,
    [input, '418'],
  ],
  'i18n-plural-cldr': [/9[.,]876[.,]50/, [input, '9876.5']],
  'json-diff-patch': [/\/river/, [text, '{}'], [text, '{"river":7}', 1]],
  'json-lines-studio': [/river-27/, [text, '{"id":"river-27"}']],
  'json-schema-lab': [/river\??:\s*number/, [text, '{"river":23}']],
  'latex-formula-lab': [/unclosed/i, [text, 'x^{2']],
  'license-header-gen': [/Apache License/, 'Apache-2.0'],
  'markdown-preview': [
    /River Stone/,
    'Source',
    [text, '# River Stone'],
    'Preview',
  ],
  'markdown-table-lab': [/\\begin\{tabular/, 'LATEX'],
  'math-matrix-stats': [/\b1331\b/, [input, '11*11*11']],
  'mcp-config-validator': [
    /MCP_NO_TRANSPORT/,
    [text, '{"mcpServers":{"oak":{}}}'],
  ],
  'mermaid-studio': [/Authorization|Auth Server|Token/i, 'OAuth Sequence'],
  'mock-data-gen': [/INSERT INTO/i, 'SQL'],
  'network-port-atlas': [/PostgreSQL/i, [input, '5432']],
  'nginx-caddy-gen': [/reverse_proxy/, 'Caddy'],
  'oauth-pkce-oidclab': [/client_id=river-client/, [input, 'river-client', 2]],
  'openapi-explorer': [
    /curl -X POST .*\/v1\/embeddings/,
    /POST\s*\/v1\/embeddings/,
  ],
  'parquet-arrow-sizer': [/\d+(\.\d+)?\s*KB/i, [input, '100']],
  'plugin-scaffold-gen': [/dsh-river-tool/, [input, 'river-tool']],
  'prompt-eval-rubric': [/Score:\s*40%/, [text, 'invalid', 1]],
  'prompt-token-compactor': [
    /\[2\]\{river\}/,
    [text, '[{"river":1},{"river":2}]'],
  ],
  'protobuf-schema-lab': [
    /interface River/,
    [text, 'syntax = "proto3";\nmessage River {\n string name = 1;\n}'],
  ],
  'python-dep-auditor': [
    /PY_TRUSTED_HOST_INSECURE/,
    [text, '--trusted-host fixture.invalid\nwheel==1.0'],
  ],
  'rag-chunking-lab': [/River stone sample/, [text, 'River stone sample']],
  'redis-resp-studio': [/\$4.*PING/s, [input, 'PING']],
  'regex-cron-lab': [/\d{4}-\d{2}-\d{2}T/, 'Cron'],
  'semver-range-lab': [
    /Max Satisfying:\s*9\.2\.1/,
    [input, '^9.0.0', 1],
    [text, '9.2.1\n10.0.0'],
  ],
  'session-exporter': [/^\s*\{/m, ['select', 'json']],
  'sql-ddl-erd': [
    /interface River/i,
    [text, 'CREATE TABLE river (id INTEGER PRIMARY KEY);'],
    'TypeScript',
  ],
  'sql-formatter-lab': [
    /SELECT\s+pebble\s+FROM\s+river/,
    [text, 'select pebble from river'],
  ],
  'ssh-config-studio': [/18082:127\.0\.0\.1/, [input, '18082']],
  'svg-icon-inspector': [/data:image\/svg/, 'Data URI'],
  'text-diff-lab': [/\+river/, [text, 'stone'], [text, 'river', 1]],
  'time-zone-planner': [/00:00 UTC\s+Shanghai:08h/, 'Overlap'],
  'toml-config-lab': [/"river":\s*23/, [text, 'river = 23']],
  'tsconfig-eslint-auditor': [/JSONC parse error/, [text, '{']],
  'unicode-i18n-lab': [/U\+03A9/i, [text, 'Ω']],
  'unit-num-converter': [/1111 1111/, 'HEX / BIN', [input, '255']],
  'url-query-studio': [
    /Removed 1 tracker parameter/,
    [text, 'https://fixture.invalid/?utm_source=oak&keep=7'],
    'Strip Trackers',
  ],
  'xml-html-tree': [/"river"/, [text, '<river>stone</river>'], 'JSON'],
  'yaml-k8s-linter': [
    /K8S_PRIVILEGED/,
    [
      text,
      'apiVersion: v1\nkind: Pod\nmetadata:\n  name: oak\nspec:\n  containers:\n    - name: oak\n      image: oak:1\n      securityContext:\n        privileged: true',
    ],
  ],
};

export async function exercise(name, panel) {
  if (!Object.hasOwn(cases, name)) return null;
  const [pattern, ...steps] = cases[name];
  const before = await panel.innerText();
  for (const step of steps) {
    if (!Array.isArray(step))
      await panel
        .getByRole('button', { name: step, exact: typeof step === 'string' })
        .click();
    else {
      const [selector, value, index = 0] = step;
      const control = panel.locator(selector).nth(index);
      if (selector === 'select') await control.selectOption(value);
      else await control.fill(value);
    }
  }
  await panel
    .page()
    .waitForFunction(
      ({ source, flags }) =>
        new RegExp(source, flags).test(
          document.querySelector('main').innerText,
        ),
      { source: pattern.source, flags: pattern.flags },
    );
  const after = await panel.innerText();
  assert(!pattern.test(before) && pattern.test(after), 'output mismatch');
  return pattern === offline ? 'offline-error' : 'local';
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { convertAllCases, transformLines } from '../src/case-core.mjs';
import { apply } from '../src/index.mjs';

test('convertAllCases splits acronym/camelCase cleanly and transformLines sorts & dedupes', () => {
  const c = convertAllCases('HTTPResponseParserV2');
  assert.equal(c.snake_case, 'http_response_parser_v2');
  assert.equal(c.camelCase, 'httpResponseParserV2');
  assert.equal(c['kebab-case'], 'http-response-parser-v2');
  assert.equal(c.SCREAMING_SNAKE_CASE, 'HTTP_RESPONSE_PARSER_V2');

  const l = transformLines('b\na\nb\n  c \n\n', { sort: 'asc', dedupe: true });
  assert.equal(l.finalCount, 3);
  assert.equal(l.output, 'a\nb\nc');
});

test('host plugin serves /case and /dedupe-lines slash commands', async () => {
  const cmds = new Map();
  await apply({
    effect: (fn) => fn(),
    webServer: { register: () => () => {} },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  });

  const r1 = await cmds.get('case').handler({ rawInput: 'my_api_gateway' });
  assert.equal(r1.kind, 'success');
  assert.match(r1.text, /PascalCase\s+MyApiGateway/);

  const r2 = await cmds.get('dedupe-lines').handler({ rawInput: 'z, a, z, m' });
  assert.equal(r2.kind, 'success');
  assert.match(r2.text, /a\nm\nz/);
});

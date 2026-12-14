import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generateOperationSkeleton, parseGraphqlSdl } from '../src/gql-core.mjs';
import { apply } from '../src/index.mjs';

const SDL = `
  scalar DateTime
  enum Status { ACTIVE ARCHIVED }
  type User { id: ID! name: String! bestFriend: User }
  input CreateUserInput { name: String! status: Status! }
  type Query { user(id: ID!): User }
  type Mutation { createUser(input: CreateUserInput!): User! }
`;

test('parseGraphqlSdl extracts types, detects unknown refs & generates cycle-safe query skeletons', () => {
  const parsed = parseGraphqlSdl(SDL);
  assert.equal(parsed.counts.types, 3);
  assert.equal(parsed.counts.inputs, 1);
  assert.equal(parsed.counts.enums, 1);
  assert.equal(parsed.counts.operations, 2);
  assert.equal(parsed.warnings.length, 0);

  const q = generateOperationSkeleton(parsed, 0, 2);
  assert.match(q.query, /query User\(\$id: ID!\)/);
  assert.match(q.query, /name/);
  assert.equal(q.variables.id, 'id_123');

  const m = generateOperationSkeleton(parsed, 1, 2);
  assert.match(m.query, /mutation CreateUser\(\$input: CreateUserInput!\)/);
  assert.deepEqual(m.variables.input, { name: 'sample', status: 'ACTIVE' });

  const broken = parseGraphqlSdl('type Query { ghost: MissingType! }');
  assert.equal(broken.warnings.length, 1);
  assert.match(broken.warnings[0], /MissingType/);
});

test('host plugin serves /gql-types slash command and /gql-lab-api/read', async () => {
  let route;
  const cmds = new Map();
  const ctx = {
    effect: (fn) => fn(),
    webServer: { register: (r) => { route = r; return () => {}; } },
    inject: (_deps, cb) => cb({
      effect: (fn) => fn(),
      commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
    }),
  };
  await apply(ctx);

  const dir = await mkdtemp(join(tmpdir(), 'dsh-gql-'));
  try {
    const file = join(dir, 'schema.graphql');
    await writeFile(file, SDL, 'utf8');
    const out = await cmds.get('gql-types').handler({ rawInput: file });
    assert.equal(out.kind, 'success');
    assert.match(out.text, /ops=2/);
    assert.match(out.text, /createUser/);

    let status, body;
    await route.handler(
      { method: 'GET', url: `/gql-lab-api/read?file=${encodeURIComponent(file)}` },
      { writeHead: (c) => { status = c; }, end: (v) => { body = JSON.parse(v); } },
    );
    assert.equal(status, 200);
    assert.equal(body.parsed.counts.operations, 2);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

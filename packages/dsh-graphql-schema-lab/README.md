# dsh-graphql-schema-lab

Offline zero-dependency GraphQL SDL parser, unresolved-type linter, and cycle-safe runnable query/mutation skeleton + sample `$variables` generator for DeepSeek Harness (`0.2.2-rc.5+`).

## Features
- Parses `type`, `input`, `interface`, `enum`, `union`, and `scalar` definitions with docstring/comment stripping.
- Detects duplicate type definitions, empty blocks, and unresolved custom type references.
- Generates runnable GraphQL operations & JSON variable payloads for every `Query`, `Mutation`, and `Subscription`.
- Zero-token slash command: `/gql-types <schema.graphql>`.

## License
MIT © 2026 kiive357q

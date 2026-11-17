# TRD-000 Architecture

> Load this when you need the stack, the conventions or a contract shared by more than one PRD.

status: approved
owner: owner · approver: owner · reviewed: 2026-11-16 · vision: ../../vision.md

## Stack and constraints

| Choice | Why | ADR |
|---|---|---|
| Node 22, ES modules, no dependencies | Vision principle 2 | none |
| `node:test` for every test | No dependencies | none |
| One JSON file as the data store | Vision principle 1; hard to reverse because readers' files outlive versions | ADR-001 |

## Conventions

Source in `src/<module>/`, tests in `test/<module>.test.js`, one exported function per command. Errors exit with code 1 and print one line to stdout. No module reads another module's internals; modules talk through the contract files.

## Shared contracts

| Contract | Used by | Path of the real file (created in the build's foundation step) |
|---|---|---|
| Book shape and `assertBook` | store, catalog, cli | `src/contract/book.js` |
| Store interface (`load`, `save`) | store, catalog | `src/contract/store.js` |

## Cross-cutting decisions

Security and privacy: Shelf reads and writes one local file, never the network. Observability: none beyond exit codes. Deployment: installed as a Node script (`bin/shelf.js`).

## Alternatives considered

| Option | Trade-off | Why it lost or won |
|---|---|---|
| SQLite file | Faster queries, needs a native dependency | Lost: violates the no-dependency principle and 1,000 books fit a JSON file |
| JSON file | Slower at scale, human readable, no dependency | Won |

## Open questions

| # | Item | Owner | Adopted default |
|---|---|---|---|

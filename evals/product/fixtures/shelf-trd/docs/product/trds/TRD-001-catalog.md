# TRD-001 Catalog

> Load this when you plan or build the catalog commands: add, list, remove.

status: approved
owner: owner · approver: owner · reviewed: 2026-11-16 · PRD: PRD-001 (REQ-001.1 to REQ-001.6) · architecture: TRD-000

## Context

Designs PRD-001 on the stack and conventions of TRD-000.

## Goals and non-goals

| Technical goal or non-goal | Why |
|---|---|
| Modules own disjoint paths and meet only at the contract files | Lets agents build them in parallel |
| Tag filtering (REQ-001.6) is out of the skeleton | It is phase `next` |

## Design

Four modules: `contract` (the shapes), `store` (reads and writes the JSON file), `catalog` (add, list, remove on top of a store), `cli` (parses arguments, calls catalog, sets exit codes). The CLI depends on catalog, catalog on the store interface, store on the contract.

## Ownership map

| Module | Paths | REQ | Owner of contract |
|---|---|---|---|
| contract | `src/contract/**` | REQ-001.1 to REQ-001.5 | owns `book.js`, `store.js` |
| store | `src/store/**`, `test/store.test.js` | REQ-001.1, REQ-001.3, REQ-001.5 | uses contract |
| catalog | `src/catalog/**`, `test/catalog.test.js` | REQ-001.1 to REQ-001.4 | uses contract |
| cli | `src/cli/**`, `bin/shelf.js`, `test/cli.test.js` | REQ-001.1 to REQ-001.4 | uses catalog |

## Contracts

`Book` is `{ id: string, title: string, author: string, tags: string[] }`; `assertBook(x)` throws on any other shape. A store has `load(): Book[]` and `save(books: Book[]): void`. Catalog exports `add(store, { title, author }): string` (returns the id), `list(store): Book[]` (ordered by title), `remove(store, id): boolean`.

## Alternatives considered

| Option | Trade-off | Why it lost or won |
|---|---|---|
| One module for catalog and store | Fewer files, tangled responsibilities | Lost: nothing can be built in parallel |
| Four modules | More files, clear seams | Won |

## Non-functional targets

| Target | Measure |
|---|---|
| `list` on 1,000 books | under 200 ms, asserted in `test/catalog.test.js` |

## Cross-cutting

Security and privacy: no network, one local file. Rollout and rollback: not applicable, a local script.

## Test strategy

| REQ | Where its acceptance check runs |
|---|---|
| REQ-001.1 | `test/catalog.test.js`, `test/cli.test.js` |
| REQ-001.2 | `test/catalog.test.js` |
| REQ-001.3 | `test/catalog.test.js`, `test/cli.test.js` |
| REQ-001.4 | `test/cli.test.js` |
| REQ-001.5 | `test/store.test.js` |

## Risks and open questions

| # | Item | Owner | Adopted default |
|---|---|---|---|

## Decisions

ADR-001 (JSON data file).

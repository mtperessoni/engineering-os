# TRD-005 Lending

<!-- Path: trds/TRD-005-lending/README.md. The entry; header, map, contracts and decisions live here. -->

> Load this when you plan or build the lending commands: lend, return, lent and history.

status: approved
owner: owner · approver: owner · reviewed: 2026-11-16 · PRD: PRD-005 (../../prds/PRD-005-lending/README.md) · architecture: TRD-000 (../TRD-000-architecture/README.md)

## Context

Designs PRD-005 on the stack and conventions of TRD-000 and on the catalog of TRD-001. Lending adds a second kind of record, the loan, to the one JSON data file of ADR-001. It reads books through the existing catalog and never changes a book.

## Goals and non-goals

| Technical goal or non-goal | Why |
|---|---|
| Loans live in the same data file as books | ADR-001: one file, so a reader backs up one thing |
| A loan is never deleted; a return closes it | REQ-005.10 and `history` need the closed loans |
| Lending code changes no book and no catalog module | The catalog build may run in parallel with lending |
| The overdue limit is a constant in one place | Open question 1 of PRD-005 is still open |
| Reminders and messages to a borrower are out | PRD-005 non-goal: no network |

## Design

Four modules: `loan` (the shape of a loan, a contract file), `ledger` (lend, return, open loans, history and the overdue mark on top of a store), `store` (gains two methods to load and save loans), and `cli` (parses the lending arguments, calls the ledger, sets exit codes). The CLI depends on the ledger and on the catalog's `list` for the `(lent)` mark; the ledger depends on the store interface and on `loan`.

```text
bin/shelf.js
    |
  src/cli  --- lending commands ---> src/ledger --> src/contract/loan.js
    |                                   |
    +--- list (catalog) <-- marks --+   +--> store.loadLoans / store.saveLoans
                                        |
                                   shelf.json  { "books": [...], "loans": [...] }
```

A lend loads the loans, checks that the book exists (through the catalog) and that no open loan holds it, appends a loan and saves. A return finds the open loan of the book, sets its return date and saves. `lent` filters the open loans and joins the book titles. `history` filters by book. Every command reads the file once and writes it at most once, so there is no partial state to repair.

## Ownership map

<!-- Detail: the NN-<area>.md holding this module's design, or "—". This column is the TRD's context map. -->

| Module | Paths | REQ | Tests | Detail |
|---|---|---|---|---|
| loan | `src/contract/loan.js` | REQ-005.1, REQ-005.7 | `test/loan.test.js` | — |
| ledger | `src/ledger/**`, `test/ledger.test.js` | REQ-005.1 to REQ-005.3, REQ-005.5 to REQ-005.12 | `test/ledger.test.js` | 01-ledger.md |
| store | `src/store/loans.js`, `test/store-loans.test.js` | REQ-005.1, REQ-005.7, REQ-005.10 | `test/store-loans.test.js` | — |
| cli | `src/cli/lending.js`, `bin/shelf.js`, `test/cli-lending.test.js` | REQ-005.1 to REQ-005.9, REQ-005.13 | `test/cli-lending.test.js` | — |
| catalog mark | `src/catalog/lent-mark.js`, `test/lent-mark.test.js` | REQ-005.4 | `test/lent-mark.test.js` | — |

`loan` owns `src/contract/loan.js`; `store` owns `src/store/loans.js` and nothing else in the store folder; the other modules use them.

## Contracts

`Loan` is `{ id: string, bookId: string, borrower: string, lentOn: string, returnedOn: string | null }`, dates as `YYYY-MM-DD`; `assertLoan(x)` throws on any other shape. The store gains `loadLoans(): Loan[]` and `saveLoans(loans: Loan[]): void`; the existing `load` and `save` keep their meaning. The ledger exports `lend(store, bookId, borrower, on)`, `giveBack(store, bookId, on)`, `openLoans(store)`, `historyOf(store, bookId)` and `isOverdue(loan, today)`.

The data file after the first lend looks like this; the `books` key is the catalog's and stays as it is:

```json
{
  "books": [
    { "id": "b1", "title": "Dune", "author": "Frank Herbert", "tags": [] }
  ],
  "loans": [
    { "id": "1", "bookId": "b1", "borrower": "Ana", "lentOn": "2026-11-16", "returnedOn": null }
  ]
}
```

Command surface and failure messages, one line each; the CLI owns the text, the ledger owns the errors:

| Command | Success output | Failure | Exit code |
|---|---|---|---|
| `shelf lend <id> <borrower> [--on <date>]` | the loan id | `already lent to <borrower>`, `not found` | 0, 1 |
| `shelf return <id> [--on <date>]` | nothing | `not lent`, `not found` | 0, 1 |
| `shelf lent` | one line per open loan, or `nothing lent` | none | 0 |
| `shelf history <id>` | one line per loan, newest first | `not found` | 0, 1 |

Ledger errors are two classes, `AlreadyLent` and `NotLent`, both defined in `src/ledger/errors.js`. The CLI maps them to messages; any other error is a bug and prints its message with exit code 1, as TRD-000's conventions say.

The real files are `src/contract/loan.js` and the additive part of `src/contract/store.js`. The foundation step creates both before any lending module starts.

## Data flow per command

| Command | Reads | Writes | Calls |
|---|---|---|---|
| `lend` | books, loans | loans | catalog `list` to find the book, `ledger.lend` |
| `return` | books, loans | loans | catalog `list` to find the book, `ledger.giveBack` |
| `lent` | books, loans | nothing | `ledger.openLoans`, `ledger.isOverdue`, catalog `list` for titles |
| `history` | books, loans | nothing | catalog `list` to find the book, `ledger.historyOf` |
| `list` | books, loans | nothing | catalog `list`, then the lent mark from `src/catalog/lent-mark.js` |

The lent mark is a function from a list of books and the open loans to the same list with the marked titles. It lives in its own file so the catalog module keeps no knowledge of loans: the CLI composes the two, and the catalog build does not wait for lending.

## Build order

Tasks are the plan's job, but the dependency shape is part of the design:

1. Contract first: `loan.js` and the additive store methods, then freeze.
2. The store loans file and the ledger, which do not touch the same paths and can run together.
3. The lent mark, which only needs the contract.
4. The CLI, which needs the ledger and the lent mark.

Nothing in lending edits a catalog path except the single CLI entry (`bin/shelf.js`), which gets one new import per command group.

## Alternatives considered

| Option | Trade-off | Why it lost or won |
|---|---|---|
| A `loans` array in the same JSON file | One file to back up, one load per command | Won |
| A second file `loans.json` | The book file stays untouched, two files to keep in step | Lost: a half-written pair after a crash, and ADR-001 says one file |
| A `loan` field on each book | No join to list open loans | Lost: history needs many loans per book and would grow the book shape |
| Delete a loan on return | Smaller file | Lost: REQ-005.9 and REQ-005.10 need the history |

## Non-functional targets

| Target | Measure |
|---|---|
| `shelf lent` on 200 loans | under 200 ms, asserted in `test/ledger.test.js` |
| `shelf lend` on a file with 1,000 books and 200 loans | under 200 ms, asserted in `test/cli-lending.test.js` |
| Data file growth per loan | at most 150 bytes, read from a test fixture |

## Cross-cutting

Security and privacy: no network, one local file; the borrower name is free text the reader typed, stored as given and never logged. Observability: none beyond exit codes. Rollout and rollback: the new `loans` key is ignored by the catalog modules, so removing the lending commands leaves a readable file. Migration: a file written before this TRD has no `loans` key; the store returns an empty list for it and writes the key on the first lend.

## Test strategy

Each module's own tests are in the map. Checks outside a module's tests:

| REQ | Where its acceptance check runs |
|---|---|
| REQ-005.13 | `test/cli-lending.test.js`, one case per lending command |
| REQ-005.4 | `test/cli-lending.test.js`, end to end through `shelf list` |

## Failure modes

| Failure | Effect | Handling |
|---|---|---|
| The data file has no `loans` key | A file from before this TRD | `loadLoans` returns an empty list; the first lend writes the key |
| A loan names a book id that no longer exists | `lent` cannot print a title | Print the id in place of the title; never drop the loan |
| `saveLoans` fails half way | A truncated file | The store writes a temporary file and renames it over the data file |

## Risks and open questions

| # | Item | Owner | Adopted default |
|---|---|---|---|
| 1 | Adding `loadLoans` and `saveLoans` to `src/contract/store.js` changes a TRD-000 shared contract | owner | Additive only: no existing method changes, and the foundation commit freezes the result |
| 2 | The overdue limit is not decided (PRD-005 open question 1) | owner | 30 days, a constant in `src/ledger/overdue.js` |
| 3 | Two shell sessions lending at the same moment can lose a write | owner | Accepted: Shelf is for one reader on one machine, as the vision says |
| 4 | A borrower name with different spelling counts as another borrower | owner | Accepted: `lent` prints names as typed; no merge |

## Decisions

ADR-001 (JSON data file) applies unchanged. No new ADR: the additive store methods are reversible and the loan shape is local to this TRD. Reconsider if a second kind of record is added to the file; that is the point where a schema version becomes worth an ADR.

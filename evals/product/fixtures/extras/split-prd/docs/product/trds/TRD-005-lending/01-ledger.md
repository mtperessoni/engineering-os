# TRD-005 Lending · 01 Ledger

> Load this when you build the ledger module: lend, return, open loans, history and the overdue mark. Read with ./README.md (map, contracts).

Satisfies: REQ-005.1 to REQ-005.3, REQ-005.5 to REQ-005.12

## Design detail

The ledger is pure: every function takes a store and returns data, and only `lend` and `giveBack` call `saveLoans`. It never prints; the CLI formats.

- **Lend.** Load the loans. If an open loan (`returnedOn` is `null`) has the same `bookId`, throw `AlreadyLent` carrying the borrower, which the CLI turns into `already lent to <borrower>` (REQ-005.2). Otherwise append `{ id, bookId, borrower, lentOn: on ?? today, returnedOn: null }` and save. The id is the next integer after the highest loan id.
- **Give back.** Find the open loan of the book. None: throw `NotLent` (REQ-005.8). Otherwise set `returnedOn` to the given date or today's and save. The loan stays in the list (REQ-005.10).
- **Open loans.** The loans with `returnedOn` equal to `null`, sorted by `lentOn` ascending (REQ-005.3); ties keep file order. An empty result is an empty list; the CLI prints `nothing lent` (REQ-005.5).
- **History.** Every loan of the book, open and closed, sorted by `lentOn` descending (REQ-005.9).
- **Overdue.** `isOverdue(loan, today)` is true when the loan is open and `today` minus `lentOn` is greater than the limit in `src/ledger/overdue.js` (REQ-005.11). Dates are compared as whole days in UTC, so a daylight-saving change never moves a loan across the limit.

The ledger does not check that the book exists: the CLI asks the catalog first, so an unknown id fails in one place (REQ-005.13).

## Alternatives

| Option | Trade-off | Why it lost or won |
|---|---|---|
| Sort in the store | Callers get ordered data for free | Lost: the order is a lending rule, not a storage rule |
| Compute overdue when saving | `lent` reads a flag | Lost: the flag goes stale when the limit changes |

## Test rows

| REQ | Where its check runs |
|---|---|
| REQ-005.2 | `test/ledger.test.js`: lend twice, expect `AlreadyLent` with the first borrower |
| REQ-005.9 | `test/ledger.test.js`: two closed loans and one open one come back newest first |
| REQ-005.11 | `test/ledger.test.js`: loans 40 and 10 days old with the default limit |

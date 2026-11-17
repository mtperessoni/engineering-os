# PRD-005 Lending · 01 Lend

> Load this when you build or change lending a book. Read with ./README.md (non-goals, rows across steps, open questions).

Scenario: the reader hands a book to a friend, runs one command, and later asks which books are out.

| ID | Requirement (EARS) | Acceptance check | Phase | Evidence |
|---|---|---|---|---|
| REQ-005.1 | When the reader runs `shelf lend <id> <borrower>`, the system shall record an open loan for that book with the borrower name and today's date | test: after `lend`, the data file holds one open loan with the name and date | skeleton | owner interview |
| REQ-005.2 | If the book already has an open loan, then `shelf lend` shall exit with code 1 and print `already lent to <borrower>` | test: a second `lend` on the same book gives exit code 1 and names the first borrower | skeleton | owner interview |
| REQ-005.3 | When the reader runs `shelf lent`, the system shall print every open loan with the book title, the borrower and the date, oldest first | test: three loans added out of order print oldest first | skeleton | owner interview |
| REQ-005.4 | When the reader runs `shelf list`, the system shall mark a book with an open loan with `(lent)` after its title | test: a lent book shows `(lent)` and an unlent book does not | skeleton | owner interview |
| REQ-005.5 | While no loan is open, `shelf lent` shall print `nothing lent` and exit with code 0 | test: `lent` on an empty catalog prints `nothing lent` | skeleton | assumed |
| REQ-005.6 | When the reader runs `shelf lend <id> <borrower> --on <date>`, the system shall record that date instead of today's | test: `--on 2026-10-01` is stored as the loan date | next | owner interview |

<!-- No status, no questions, no decision log: they are in README.md. -->

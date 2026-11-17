# PRD-005 Lending · 02 Return

> Load this when you build or change getting a lent book back. Read with ./README.md (non-goals, rows across steps, open questions).

Scenario: the friend returns the book; the reader closes the loan and, a year later, asks who had it.

| ID | Requirement (EARS) | Acceptance check | Phase | Evidence |
|---|---|---|---|---|
| REQ-005.7 | When the reader runs `shelf return <id>`, the system shall close the open loan of that book with today's date | test: after `return`, `lent` no longer shows the book and the loan has a return date | skeleton | owner interview |
| REQ-005.8 | If the book has no open loan, then `shelf return` shall exit with code 1 and print `not lent` | test: `return` on an unlent book gives exit code 1 and `not lent` | skeleton | owner interview |
| REQ-005.9 | When the reader runs `shelf history <id>`, the system shall print every loan of that book, open and closed, newest first | test: two closed loans and one open one print three lines, newest first | skeleton | owner interview |
| REQ-005.10 | When a loan is closed, the system shall keep it in the data file | test: a returned loan is still in the data file and in `history` | skeleton | owner interview |
| REQ-005.11 | Where a loan is open for longer than the overdue limit, `shelf lent` shall mark it `overdue` | test: a loan dated 40 days ago prints `overdue`, one dated 10 days ago does not | next | assumed |
| REQ-005.12 | When the reader runs `shelf return <id> --on <date>`, the system shall record that date as the return date | test: `--on 2026-10-15` is stored as the return date | later | owner interview |

<!-- No status, no questions, no decision log: they are in README.md. -->

# PRD-005 Lending

<!-- Path: prds/PRD-005-lending/README.md. The entry; status, questions and log live only here. -->

> Load this when you work on lending books to other people and getting them back.

status: approved
owner: owner · approver: owner · reviewed: 2026-11-16 · vision: ../../vision.md · TRD: TRD-005 (../../trds/TRD-005-lending/README.md)

## Problem and evidence

A reader lends books to friends and forgets who has which one, and for how long. Evidence: owner interview, 2026-11.

## Users and scenarios

| Who | Triggers or does | Gets |
|---|---|---|
| Reader | Runs `shelf lend`, `shelf return`, `shelf lent` | A record of who holds which book |

Journey: 1. lend a book 2. get it back

## Goals and metrics

| Goal | Metric |
|---|---|
| Recording a loan is one command | 1 command, no prompts |
| The reader sees every open loan at once | `shelf lent` on 200 loans finishes in under 200 ms |

## Non-goals

| Not doing | Why |
|---|---|
| Reminders or messages to the borrower | They need network access, which Shelf never uses |
| Borrower accounts or contact details | Shelf is for one reader; the borrower is a name |

## Across steps

| ID | Requirement (EARS) | Acceptance check | Phase | Evidence |
|---|---|---|---|---|
| REQ-005.13 | If a lending command names a book id that does not exist, then the system shall exit with code 1 and print `not found` | test: `lend`, `return` and `history` with an unknown id each give exit code 1 and `not found` | skeleton | owner interview |

## Context map

| File | Journey step | Load when |
|---|---|---|
| [01-lend.md](01-lend.md) | 1. lend a book | You build or change `shelf lend`, `shelf lent` or the loan record |
| [02-return.md](02-return.md) | 2. get it back | You build or change `shelf return`, the loan history or overdue marks |

## Open questions

| # | Question | REQ | Owner | Due | Adopted default |
|---|---|---|---|---|---|
| 1 | After how many days does a loan count as overdue? | REQ-005.11 | owner | 2026-12-01 | 30 days |

## Decision log

| Date | Decision | Why |
|---|---|---|
| 2026-11-16 | The borrower is a free-text name, never an account | Vision: no accounts |
| 2026-11-16 | Loans are never deleted: a return closes a loan, and `history` reads closed loans | The reader asked who had a book last year |

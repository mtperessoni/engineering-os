# PRD-001 Broken

> Load this when you test the tolerant parser.

status: in-review
owner: owner · approver: owner (not yet) · reviewed: 2026-11-17 · vision: ../../vision.md · TRD: none yet

## Problem and evidence

Rows break in every way a hand edit can break them. Evidence: this fixture.

## Users and scenarios

| Who | Triggers or does | Gets |
|---|---|---|
| Tester | opens the page | a page, not a crash |

Journey: 1. First step 2. Second step

## Across steps

| Rule | Text |
|---|---|
| REQ-001.9 | A table with no ID column is shown as a plain table. |

## Context map

| File | Journey step | Load when |
|---|---|---|
| 01-first.md | First step | you test rows |
| 02-second.md | Second step | you test a missing file |

## Open questions

| # | Question | REQ | Owner | Due | Adopted default |
|---|---|---|---|---|---|
| 1 | Is the short row kept? | REQ-001.2 | owner | 2026-12-01 | Yes |

## Decision log

| Date | Decision | Why |
|---|---|---|
| 2026-11-17 | The fixture is broken on purpose | to test warnings |

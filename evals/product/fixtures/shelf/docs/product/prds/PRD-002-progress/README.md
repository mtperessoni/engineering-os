# PRD-002 Reading progress

> Load this when you work on book status, page progress or reading statistics.

status: approved
owner: owner · approver: owner · reviewed: 2026-11-16 · vision: ../../vision.md · TRD: none yet

## Problem and evidence

A reader forgets how far they got and how much they read this year. Evidence: owner interview, 2026-11.

## Users and scenarios

| Who | Triggers or does | Gets |
|---|---|---|
| Reader | Runs `shelf status`, `shelf progress`, `shelf stats` | An honest view of reading |

Journey: 1. mark a book reading 2. record the page 3. see the totals

## Goals and metrics

| Goal | Metric |
|---|---|
| Recording progress is one command | 1 command, no prompts |

## Non-goals

| Not doing | Why |
|---|---|
| Reading-speed estimates or goals | They add behavior nobody asked for |

## Requirements

| ID | Requirement (EARS) | Acceptance check | Phase | Evidence |
|---|---|---|---|---|
| REQ-002.1 | When the reader runs `shelf status <id> <want\|reading\|done>`, the system shall set that status on the book | test: status set then read back from the data file | skeleton | owner interview |
| REQ-002.2 | When the reader runs `shelf progress <id> <page>`, the system shall store the page, and when the page equals the book's total pages the system shall set the status to `done` | test: progress at the last page flips status to `done` | skeleton | owner interview |
| REQ-002.3 | If the page given to `shelf progress` is greater than the book's total pages, then the system shall exit with code 1 and print `page out of range` | test: page 400 on a 300-page book gives exit code 1 | skeleton | owner interview |
| REQ-002.4 | When the reader runs `shelf stats`, the system shall print the number of books per status and the total pages read | test: three books in three statuses print three counts and the page sum | skeleton | owner interview |

## Open questions

| # | Question | REQ | Owner | Due | Adopted default |
|---|---|---|---|---|---|

## Decision log

| Date | Decision | Why |
|---|---|---|
| 2026-11-16 | Total pages is an optional field of `add` (`--pages`) | `progress` needs it to detect `done` |

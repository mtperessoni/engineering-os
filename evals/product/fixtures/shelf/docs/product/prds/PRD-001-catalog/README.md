# PRD-001 Catalog

> Load this when you work on adding, listing, removing or tagging books.

status: approved
owner: owner · approver: owner · reviewed: 2026-11-16 · vision: ../../vision.md · TRD: none yet

## Problem and evidence

A reader cannot tell what they own without opening shelves or apps. Evidence: owner interview, 2026-11.

## Users and scenarios

| Who | Triggers or does | Gets |
|---|---|---|
| Reader | Runs `shelf add`, `shelf list`, `shelf remove` in a terminal | A current list of owned books |

Journey: 1. add a book 2. list the books 3. remove a book

## Goals and metrics

| Goal | Metric |
|---|---|
| Adding a book is one command | 1 command, no prompts |
| Listing stays instant | `shelf list` on 1,000 books finishes in under 200 ms |

## Non-goals

| Not doing | Why |
|---|---|
| ISBN lookup or cover images | They need network access, which Shelf never uses |

## Requirements

| ID | Requirement (EARS) | Acceptance check | Phase | Evidence |
|---|---|---|---|---|
| REQ-001.1 | When the reader runs `shelf add <title> --author <name>`, the system shall store the book with a unique id and print that id | test: after `add`, stdout is the id and the data file holds the book | skeleton | owner interview |
| REQ-001.2 | When the reader runs `shelf list`, the system shall print every stored book ordered by title | test: three books added out of order print in title order | skeleton | owner interview |
| REQ-001.3 | When the reader runs `shelf remove <id>`, the system shall delete that book | test: after `remove`, `list` no longer shows it | skeleton | owner interview |
| REQ-001.4 | If the id given to `shelf remove` does not exist, then the system shall exit with code 1 and print `not found` | test: unknown id gives exit code 1 and `not found` | skeleton | owner interview |
| REQ-001.5 | When the data file does not exist, the system shall create it on the first write | test: `add` in an empty directory creates the file | skeleton | assumed |
| REQ-001.6 | Where a book has tags, `shelf list --tag <tag>` shall print only the books with that tag | test: two tagged and one untagged book, filter returns the two | next | owner interview |

## Open questions

| # | Question | REQ | Owner | Due | Adopted default |
|---|---|---|---|---|---|

## Decision log

| Date | Decision | Why |
|---|---|---|
| 2026-11-16 | Tags are in the `next` phase | The skeleton only needs add, list and remove |

# PRD-003 Export

> Load this when you work on exporting the catalog to other tools.

status: in-review
owner: owner · approver: owner · reviewed: 2026-11-16 · vision: ../../vision.md · TRD: none yet

## Problem and evidence

Readers want their list outside Shelf. Evidence: assumed.

## Users and scenarios

| Who | Triggers or does | Gets |
|---|---|---|
| Reader | Runs `shelf export` | A file other tools can open |

## Goals and metrics

| Goal | Metric |
|---|---|
| Export is fast and easy | Readers like it |

## Requirements

| ID | Requirement (EARS) | Acceptance check | Phase | Evidence |
|---|---|---|---|---|
| REQ-003.1 | When the reader runs `shelf export`, the system shall write the catalog to a file in the chosen format | test: export writes a file | skeleton | assumed |
| REQ-003.2 | The system shall handle large catalogs well | | skeleton | assumed |

## Open questions

| # | Question | REQ | Owner | Due | Adopted default |
|---|---|---|---|---|---|
| 1 | Which formats does the first release export? | REQ-003.1 | | | |

## Decision log

| Date | Decision | Why |
|---|---|---|

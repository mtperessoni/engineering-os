# PRD-004 Version flag

> Load this when you work on how Shelf reports its own version.

status: approved
owner: owner · approver: owner · reviewed: 2026-11-16 · vision: ../../vision.md · TRD: none yet

## Problem and evidence

A reader reporting a problem cannot say which Shelf they run. Evidence: owner interview, 2026-11.

## Users and scenarios

| Who | Triggers or does | Gets |
|---|---|---|
| Reader | Runs `shelf --version` | The installed version |

## Goals and metrics

| Goal | Metric |
|---|---|
| A reader can state their version | `shelf --version` prints it and exits in under 100 ms |

## Non-goals

| Not doing | Why |
|---|---|
| Update checks | They need network access, which Shelf never uses |

## Requirements

| ID | Requirement (EARS) | Acceptance check | Phase | Evidence |
|---|---|---|---|---|
| REQ-004.1 | When the reader runs `shelf --version`, the system shall print the version from `package.json` and exit with code 0 | test: stdout equals the `version` field of `package.json` | skeleton | owner interview |

## Open questions

| # | Question | REQ | Owner | Due | Adopted default |
|---|---|---|---|---|---|

## Decision log

| Date | Decision | Why |
|---|---|---|

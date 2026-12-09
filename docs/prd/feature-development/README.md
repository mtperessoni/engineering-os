# feature-development

> Load this when you want to know what the feature skill does, why it is light and how it is judged. The version it describes is on [INDEX.md](../INDEX.md).

## Problem

Feature work is the largest use case by time: 23 sessions in the use-case scan, a median of 7 owner turns and 73 active minutes per session, 46.7 hours a month. Most of those turns re-establish what a plan should have settled once. The playbook up to v0.4.3 answered with a contract run: 15.9k tokens read at the start and about 30k before its first gate, every heavy step in the main thread, and the proof run twice. An audit before its first use, in plan 031, found the costs already measured on bug-resolution and pr-feedback.

## What it does

It takes a ticket's new or changed behaviour to a tested change. It runs on its own between three stops and asks at once when something blocks it or is in doubt, never assuming what is not confirmed.

| Phase | What it produces | Stops for the owner |
|---|---|---|
| Read | the ticket and every comment, redacted | only on a doubt |
| Map | impact, callers and regression risks, open questions, what the tests need, from one subagent | only on a doubt |
| Plan | one complete plan: what changes per AC, questions, risks, how each AC is tested | always |
| Build | the code, with unit and integration tests written first | only on a doubt |
| Review | at most 3 rounds, stopping at the first with no Critical or High | only on a doubt |
| Validate | diff, review and plan items | always: the tests start on the owner's ok |
| Tests | unit and integration; e2e against the real API or through a browser test runner; the full suite once | only on a doubt |
| Ship | push, PR and ticket comment, each drafted in full | always: nothing leaves before the answer |

## Goals

- One plan settles everything to be done and answered, before any edit.
- Every AC has a test, and every regression risk a check.
- Review ends as soon as it finds nothing serious.
- A fix found late reruns what it can reach, then the full suite once if product code changed; the phase does not restart.
- No random path: a doubt becomes a question, a confirmed fact needs none.

## Non-goals

- A reported defect, regression or failed QA check (bug-resolution), a teammate's PR (pr-review), comments on the owner's own PR (pr-feedback).
- Transitioning the ticket, approving, merging, deploying.
- Step-by-step records: the ledger holds gates, answers, side effects, reviews and processes, which is what the cockpit's stages read.

## Why a skill

It signs no run contract, so it pays for no contract text. It keeps a small run record because its work can span sessions and the owner's answers must survive them. The rules it needs are stated once in `SKILL.md`, and the costs it avoids are in [efficiency.md](../../standards/playbook-authoring/efficiency.md).

## How it is judged

| Measure | Target | Checked by |
|---|---|---|
| Load at the start | about 6k tokens | reported by `tools/playbooks/budget.test.mjs` |
| Load up to the plan | about 8k tokens | reported by `tools/playbooks/feature-development-skill.test.mjs` |
| The flow | the owner's order, on a real run | the eval `evals/fixtures/shelf-app/cases/feature-title-search` |
| Tokens and minutes per run | set from the first run of that eval | `tools/run-log` |

The agent's text: [playbooks/feature-development/SKILL.md](../../../playbooks/feature-development/SKILL.md).

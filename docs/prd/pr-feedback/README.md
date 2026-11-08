# pr-feedback

> Load this when you want to know what the PR-feedback skill does, why it is a skill and how it is judged. The version it describes is on [INDEX.md](../INDEX.md).

## Problem

Review comments on the owner's own PRs took 12 of 106 sessions in 30 days (11 %). The playbook up to v0.4.3 handled them with a run folder, a ledger, two owner sheets and a fixed verification stack. Its audited field run on 2026-11-08 covered two PRs and 18 threads: 54 minutes and 44.5M tokens, with nothing pushed or posted when the owner stopped it. The fixes themselves were done at minute 24. The other 30 minutes went to e2e, the full suite and the review, which changed one line of code. Direct requests did the same kind of job for 1.4M to 25.7M tokens, shipped.

## What it does

One quick task: read each comment, decide whether it makes sense, fix it or answer it with evidence, then push, reply and resolve. The request is the authorization; `--draft` stops before any edit or outward action. The owner sees the closing table at the permission prompt of the first outward call, so no extra sheet or turn is needed.

## Goals

- Every open thread ends answered and resolved, or listed for the owner.
- A defect is fixed with a test seen red first.
- A false positive is answered with what refutes it, never with a code change.
- The owner's unpushed fixes are not redone.
- The PR's history stays intact: new commits, no amend, no rebase, no force-push.
- Verification is proportional to the change: e2e is the exception, and the full suite runs only when a change breaks a test.

## Non-goals

- Someone else's PR (pr-review), a ticket's defect or new behaviour (bug-resolution, feature-development), merge conflicts as the only ask.
- Approving, merging, transitioning the ticket, force-pushing.
- Run records: metrics come from the session transcripts through `tools/run-log`.

## Why a skill

The [taxonomy](../../architecture/taxonomy.md) defines a skill as a method that opens no run folder and records no gates, which is what this task needs. It stays under `playbooks/pr-feedback/` so that the install hook and the cockpit keep finding it without changes.

## How it is judged

| Case | Target (per session, from `tools/run-log`) |
|---|---|
| Up to 5 threads | at most 2M tokens and 5 minutes |
| About 18 threads on two PRs | at most 10M tokens and 15 minutes |

These targets are projections until the first field run. Scenario cases are in the project's Vault, under `evals/pr-feedback/`.

The agent's text: [playbooks/pr-feedback/SKILL.md](../../../playbooks/pr-feedback/SKILL.md).

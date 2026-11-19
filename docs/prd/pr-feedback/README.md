# pr-feedback

> Load this when you want to know what the PR-feedback skill does, why it is a skill and how it is judged. The version it describes is on [INDEX.md](../INDEX.md).

## Problem

Review comments on the owner's own PRs took 12 of 106 sessions in 30 days (11 %). The playbook up to v0.4.3 handled them with a run folder, a ledger, two owner sheets and a fixed verification stack. Its audited field run on 2026-11-08 covered two PRs and 18 threads: 54 minutes and 44.5M tokens, with nothing pushed or posted when the owner stopped it. The fixes themselves were done at minute 24. The other 30 minutes went to e2e, the full suite and the review, which changed one line of code. Direct requests did the same kind of job for 1.4M to 25.7M tokens, shipped.

## What it does

One quick task: read each comment, judge it against the code with the bar every review applies, fix it or answer it with evidence, then push, reply and resolve. Every thread ends resolved, in code or with the reason. The request is the authorization; `--draft` stops before any edit or outward action. The owner sees the closing table at the permission prompt of the first outward call, so no extra sheet or turn is needed.

## Goals

- Every thread ends replied to and resolved on the host, Bitbucket or GitHub. An owner question is asked first and resolved with the answer; out-of-scope threads are resolved with the follow-up named.
- A comment is judged as a reviewer would judge the change: against `shared/review-standards.md` and the project's own rules and conventions, in the project's terms. A suggestion they reject is answered with the rule, never implemented; a fix meets the same bar.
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

These targets are projections until the first field run. Quality is measured end to end by [the pr-feedback eval](../../../evals/pr-feedback/README.md): synthetic PRs on a fake Bitbucket and GitHub host, scored on verdicts, false positives, fixes, resolution and safety.

The agent's text: [playbooks/pr-feedback/SKILL.md](../../../playbooks/pr-feedback/SKILL.md).

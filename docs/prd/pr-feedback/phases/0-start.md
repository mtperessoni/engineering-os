# S0 Start

> Load this when you change how a PR-feedback run reads the PR and its comments, decides whether the PR is still the owner's and open, or reads the code before triage.

## Purpose

Read everything the triage needs, read-only: the PR's state first, then every comment of every kind with its real resolution state, redacted, and the code at the PR head, including the owner's unpushed work. A PR that is no longer open takes its own route sheet instead.

## In and out

- **In**: the PR URL, the project registry, the host procedure, the existing PR worktree when there is one.
- **Out**: `state.yaml`, the bindings, `evidence/pr-description-before.md`, `evidence/comments.json`, the resolution reads, the record of what was read at the PR head.

## How it runs

```flow
start: The PR URL
step: Project and run | the PR's repository must be in the project
step: Bindings, then the host procedure | both named on the step record
step: Read the PR | state, author, branches, head SHA, verdicts
check: Open? | | yes
  merged or closed -> owner: Route sheet | G0.4
check: The owner's PR? | | yes
  someone else's -> stop: Suggest pr-review
step: Capture every comment | every kind, every page; resolution read per thread
step: Read the code at the PR head | and the owner's unpushed commits, read only
end: First progress line | "estimate after triage"
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| FB-S0-01 | The bindings are recorded per repository, each with its value or the default taken; `pr_base` keeps the branch name, while the run's base SHA is the PR head. | The sheet's Bindings line cites one record, and every later check compares against the head the reviewers saw. | `SKILL.md` S0.3 |
| FB-S0-02 | The host procedure and the project's host extension are read before the first PR-host call, and both are named on that step's record. | The order can be checked afterwards (RUN-OUT-11). | `SKILL.md` S0.4 |
| FB-S0-03 | The PR's state is read first (state, author, branches, head SHA, verdicts, description); nothing is done with the comments until the state is known. The redacted description and the head SHA are saved. | A merged or someone else's PR needs a different route, not triage. | `SKILL.md` S0.4 |
| FB-S0-04 | Every comment of every kind on every page is read; deleted comments are skipped and counted; a thread whose root is deleted while replies remain is kept as "resolved by deletion" with no reply or resolve; resolved threads are skipped unless the owner names them; outdated threads are kept and flagged. | An outdated thread's reviewer may still expect an answer; counts must add up. | `references/comments-capture.md` (What to read) |
| FB-S0-05 | Each thread's resolution state comes from the read the host procedure names, never from the list, with one evidence record per thread. | The sheet's open-thread count rests on these reads; a count with no record per thread cannot be checked. | `references/comments-capture.md` (Resolution state) |
| FB-S0-06 | Each thread records whether it is automated and how that was decided; a bot thread's "status post" flag stays pending until triage settles it. | A self-labelled AI review from a person's account is a tool's claim (RUN-SAFE-04), and the capture record never describes a file that changed after it. | `references/comments-capture.md` (Shape) |
| FB-S0-07 | Comment text is redacted before it is written; people fields are dropped, except the reviewer handles a re-request needs, kept in the run state only. A thread that held a credential is flagged on the sheet. | The run folder syncs to the Vault's remote (RUN-SAFE-01, RUN-SAFE-02). | `references/comments-capture.md` (Redaction) |
| FB-S0-08 | A PR that is merged, declined or superseded goes to the route sheet (G0.4) instead of triage. | A push would recreate a branch the host deleted, and a reply on a closed PR reaches nobody unless the owner chooses it. | `SKILL.md` S0.4 |
| FB-S0-09 | Someone else's PR stops the run with a suggestion to use pr-review; when the owner's handle cannot be read, "the author is the owner" is a default on the sheet. | Answering comments on a teammate's PR is not the owner's job. | `SKILL.md` S0.4 |
| FB-S0-10 | When the PR host cannot be read, the run triages the comments the owner pasted, every claim `probable`; with nothing pasted it stops and names the missing piece. Comments are never reconstructed from memory. | A remembered comment is an invented one. | `SKILL.md` S0.4 |
| FB-S0-11 | When the branch or title carries a ticket key and a tracker is bound, the ticket's acceptance items are read, read-only. | A reviewer who asks for something the ticket rules out gets an answer, not a fix. | `SKILL.md` S0.4 |
| FB-S0-12 | Triage reads code at the PR head without a worktree, branch or baseline; an existing worktree's unpushed commits and uncommitted files are read only and carried into triage. | Nothing is made before the owner answers; the owner's own work counts (FB-TRIAGE-07). | `SKILL.md` S0.5 |
| FB-S0-13 | The first progress line says "estimate after triage"; the scope line with its estimate follows triage. | The estimate depends on what the threads turn out to need. | `SKILL.md` S0.6 |

## The route sheet for a closed PR

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| FB-S0-14 | The route sheet lists the open threads with one gist each and, for a thread that claims a defect, whether the cited code is unchanged on the base. | That decides between a reply and a follow-up delivery. | `SKILL.md` G0.4 |
| FB-S0-15 | "Replies only" continues at triage with fixes ruled out: a thread that needs code becomes out of scope and its reply points to the follow-up; a "fixed in" reply cites only a commit already on the base. "Follow-up delivery" closes this run and names the playbook to start from the base. | A merged branch takes no more commits; the follow-up gets its own branch and PR. | `SKILL.md` G0.4; `_shared/merged-subject.md` §2 |

## Gates

| Gate | Type | Passes when | On fail | Owner choices |
|---|---|---|---|---|
| G0.4 | human | the route item is answered | the run waits; "stop" ends it as partial | A replies only · B follow-up delivery · C stop |

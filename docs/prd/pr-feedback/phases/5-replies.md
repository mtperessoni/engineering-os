# S3 Replies

> Load this when you change how the PR-feedback playbook re-reads the PR before drafting, drafts each reply and the other bodies, or lays out the replies sheet.

## Purpose

Draft one reply per thread, every claim worded by its evidence, and put every outward action on one sheet with each body in full. The PR is read again first, because comments and the destination branch move while the run works.

## How it runs

```flow
start: G2.1 passed, or no fix approved
step: Re-read the PR and its comments | state, remote head, new comments
check: New comments since triage? | | no
  needs a new fix -> owner: Back to the feedback sheet | a new item for that comment only
  needs only an answer -> note: Drafted, marked new
check: Destination moved or conflicting? | | no
  yes -> owner: Merge-commit item | no rebase, no force; checks again after
step: Draft every body | one reply per thread, summary, description update
step: Render check | every body
owner: Replies sheet | G3.1 | answered
end: On to the outward actions
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| FB-REPLY-01 | Before drafting, the PR and its comments are read again and recorded: state, remote head, new comments. | The PR moves while the run works. | `SKILL.md` S3.1 |
| FB-REPLY-02 | A new comment since triage is marked new; an answer to it can be drafted, but a new fix goes back to the feedback sheet as a new item for that comment only. | The owner approved a list of fixes, and this one is not on it. | `SKILL.md` S3.1 |
| FB-REPLY-03 | When the destination moved or the branch conflicts with it, a merge commit of the destination into the branch is offered as its own item (no rebase, no force), followed by the related checks and the e2e rerun. | A rebase would rewrite the commits the reviewers commented on. | `SKILL.md` S3.1 |
| FB-REPLY-04 | One reply per thread, in English, each claim worded by its status and citing the commit, the test name or the evidence path; an owner-question reply relays the owner's answer, or asks the reviewer back when the owner left it to them. | A reply the reviewer can verify closes the thread; a vague one reopens it. | `SKILL.md` S3.2 |
| FB-REPLY-05 | The host decides the form: a thread the host cannot reply to (GitHub conversation comments and review bodies) is answered in a summary comment that links it and has no resolve item; a Bitbucket re-request is a summary comment naming the reviewers; a GitHub re-request takes no body. | Each host has its own calls; an item it cannot run is never offered. | `SKILL.md` S3.2; `_shared/host-github.md` §4 |
| FB-REPLY-06 | A description update is drafted when a fix changes what the description says, from the description saved at the start. | The PR description stays true. | `SKILL.md` S3.2 |
| FB-REPLY-07 | Every body passes the render check before the sheet is shown (RUN-OUT-05). | A reply full of placeholders must never reach a reviewer. | `SKILL.md` S3.2 |
| FB-REPLY-08 | The replies sheet's facts: new commits, the PR state and branch check, test and e2e results, the review, the render check, new threads, blocked items, defaults and deviations since the go-ahead, what has left the machine, time, the tracker (this playbook drafts no ticket comment), Outside the project, Not done. | The owner decides from the sheet alone (RUN-OUT-07). | `assets/replies.md` |
| FB-REPLY-09 | Items: 1 push, 2.n each reply (with a group line), 2.s the summary, 3.n each resolve (with a group line), 4 the description, 5 the re-request, 6 the merge commit when real; approving and merging are never offered. | One answer per action, with explicit shortcuts for the common case. | `assets/replies.md` |
| FB-REPLY-10 | A "fixed in `<SHA>`" reply is posted only once that commit is on the remote; when the push is answered C or not confirmed, the reply goes to Next with its fix. | A reviewer must be able to open the commit the reply names. | `SKILL.md` G3.1; `assets/replies.md` |

## Gates

| Gate | Type | Passes when | On fail | Owner choices |
|---|---|---|---|---|
| G3.1 | human | every item answered A, B or C, each A and confirmed B ran; the render check passed; a "fixed in" reply only with its commit on the remote | an unanswered item waits; an unconfirmed push or an undefined host write goes to Next with its draft | 1 push · 2.n replies · 2.s summary · 3.n resolves · 4 description · 5 re-request · 6 merge commit |

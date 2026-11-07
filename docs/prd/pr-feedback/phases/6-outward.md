# S3 Outward actions

> Load this when you change the order in which the PR-feedback playbook pushes, replies, resolves, updates the description and re-requests review, or how a failed host call is handled.

## Purpose

Carry out each answered item, one at a time, in an order where every step can rely on the one before: the commits are on the remote before a reply names them, and a thread is resolved only after its reply is posted.

## How it runs

```flow
start: G3.1 answered
check: Merge commit answered? | item 6 | no
  yes -> step: Merge commit, then checks and e2e again | pass G2.1 again before the push
step: Push | PR state read first; no force; remote head confirmed
step: Replies and the summary | a "fixed in" reply only once its commit is on the remote
step: Resolves | each after its own reply
step: Description update
step: Re-request review
check: Any call not 2xx? | | no
  yes -> stop: Stop that item | follow the host's errors; never retry blind
end: Finish
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| FB-OUT-01 | Each item runs only on its answer in this session, one at a time, in this order: the merge commit (when answered), the push, the replies and the summary, the resolves, the description update, the re-request [R-OUT-01]. | Each step relies on the one before. | `SKILL.md` S3.4 |
| FB-OUT-02 | An answered merge commit is made from its rendered message, then the related checks and the e2e rerun run again and G2.1 must pass again before the push. | The merged code is code nobody verified yet. | `SKILL.md` S3.4 item 0 |
| FB-OUT-03 | The push reads the PR state right before it and checks the branch (the remote head still the PR head, only this run's commits ahead); it never uses force, and the remote head is then confirmed to equal the local HEAD. | A push to a merged PR whose branch was deleted would recreate it (RUN-OUT-08). | `SKILL.md` S3.4 item 1; `_shared/outward.md` §4 |
| FB-OUT-04 | A resolve runs only after its own thread's reply is posted. | A resolved thread with no answer reads as ignored. | `SKILL.md` S3.4 item 3 |
| FB-OUT-05 | A response that is not 2xx stops that item; the host procedure's error handling is followed, never a blind retry. | A blind retry can post twice. | `SKILL.md` S3.4; `_shared/host-github.md` §2 |
| FB-OUT-06 | A PR found merged, declined or superseded at this point stops the run before the push; nothing is pushed. | A push would recreate a deleted branch. | `SKILL.md` Exits |
| FB-OUT-07 | The run never approves, merges, transitions the ticket or force-pushes. | Those are the team's actions (RUN-OUT-10). | `SKILL.md` S3.4 |

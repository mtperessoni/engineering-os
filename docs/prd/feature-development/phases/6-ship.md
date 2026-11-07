# P4 Ship

> Load this when you change the feature playbook's ship sheet: what it shows, its outward items, the PR and ticket-comment bodies, or plan B and verify-only forms.

## Purpose

Show the owner everything needed to decide what leaves the machine, one item per repository and action, each body in full. The shared outward rules are [outward-and-safety](../../_shared/outward-and-safety.md).

## How it runs

```flow
start: G3.4 passed
step: Re-read the ticket
  changed -> owner: Reopen the go-ahead | ticket text never widens scope by itself
step: Render every body | PR per repository, ticket comment; render check
owner: Ship sheet | G4.4: manual checks, push, PR, ticket comment | answered
  manual check fails -> loop: Back to the build | no push or PR runs
step: Act on each A or B | push in deploy order, then PRs, then the comment
end: Finish
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| FEAT-SHIP-01 | The ticket is re-read before the sheet; a changed criterion or behaviour reopens the go-ahead. | Shipping against a changed ticket ships something already stale. | `SKILL.md` step 18 |
| FEAT-SHIP-02 | The Facts block shows the diff per slice, the review count and HEAD, tests against the baseline, the e2e specs red then N of N, the AC matrix with design parity, the DoD so far, the base check, the render check, flags and deploy order, Outside the project, blocked items, defaults and deviations since the go-ahead, what has left the machine, time and Not done. | The owner decides from the sheet alone (RUN-OUT-07). | `assets/ship.md` |
| FEAT-SHIP-03 | Manual-check items (0.n) come first, one per row still pending; a failed check sends the slice back to the build and no push or PR runs. | A failed manual check must stop the ship. | `assets/ship.md`; `_shared/ac-verify.md` §4 |
| FEAT-SHIP-04 | Pushes are offered per repository in deploy order, then a PR per repository with its base, head, title and full body (behaviour, AC n of n, tests, flags and deploy order, evidence, ticket), then the ticket comment (only with a tracker, at most 15 lines: what QA checks with which flags, tenant and role, deploy order, what waits on another team). | The producer ships before its consumer, and QA gets what it needs to check. | `SKILL.md` steps 18, 19; `assets/ship.md` |
| FEAT-SHIP-05 | Under plan B each slice's push and PR have their own ledger key and ship sheet. | Each slice ships on its own answer. | `SKILL.md` step 19 |
| FEAT-SHIP-06 | On the verify-only route the sheet holds only the ticket comment with the AC matrix result; with no tracker bound the run goes straight to Finish. | There is nothing to push. | `SKILL.md` P2 (Verify-only); `assets/ship.md` |
| FEAT-SHIP-07 | The ticket is never transitioned, and nothing is approved, merged or deployed. | Those are the team's actions (RUN-OUT-10). | `SKILL.md` step 19 |

## Gates

| Gate | Type | Passes when | On fail | Owner choices |
|---|---|---|---|---|
| G4.4 | human | every outward item answered A, B or C, and each A or confirmed B ran with its side-effect record; a C goes to Next | the run waits for unanswered items; a failed A or B is read back at its target and reported | 0.n manual checks · 1.n push per repository · 2.n PR per repository · 3 ticket comment |

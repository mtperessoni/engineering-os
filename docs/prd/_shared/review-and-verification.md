# Review and verification

> Load this when you change the review loop that bug-resolution, feature-development and pr-feedback run, or how an acceptance item is proved. pr-review is itself a review and does not use this loop.

## Purpose

"Are we 100 % green on all ACs?" is the owner's bar. These rules answer it with evidence at the HEAD that ships: a read-only reviewer reads the change before the final verification, so every review fix is verified once together with everything else, and each acceptance item is proved where a user would see it.

## Review loop

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| RUN-REV-01 | One read-only reviewer subagent reads the combined diff of every repository of the run and the approved acceptance items; it never edits, writes to a remote, posts or approves [R-REV-01]. | A fresh reader catches what the author's context hides, and a reviewer that posts bypasses the owner. | `_shared/review-brief.md` §1 |
| RUN-REV-02 | The project's review brief, when it exists, replaces the default checks but never the loop. | Teams know their own risks; the loop's guarantees stay. | `_shared/review-brief.md` §1 |
| RUN-REV-03 | The default review checks, in order: intent (the cause removed, not the symptom hidden), tests (each new test fails without the change for the stated reason), scope, regressions and contracts, security and performance, engineering quality, then the project's lenses. The reviewer also returns one `areas` line that is not a finding, giving each standards area as `none`, `n/a` or the finding numbers, and an optional `adjacent` tag marks a pre-existing problem. | The most expensive mistakes are checked first, and the coverage line shows that no area was skipped. | `_shared/review-brief.md` §2 |
| RUN-REV-09 | Under every brief, the project's included, the reviewer judges the change against the engineering standards (design and responsibility, coupling and cohesion, duplication judged by knowledge and by the project's boundaries, simplicity, clean code, front-end and back-end practice, security, performance, tests as code). The standards name what to cover and the bar to meet, never how to look or the limit of what to find, and the project's written conventions win over them. They also hold the one severity scale. Every user reads them: the reviewers of bug-resolution, feature-development, pr-feedback and ticket-tester (its P6 fix review), the reviews of product's P3 build, and the passes of pr-review. Writers keep to the same bar. | The review found what breaks but not what is badly built: of 86 findings in 46 field reviews (2026-11-18), few touched design and all of those were Low, and a reuse check ran in only 3 of 9 feature reviews, added by hand. Sources: Google engineering practices (design first, over-engineering), Sandi Metz "The Wrong Abstraction", DDD on duplication across bounded contexts, OWASP Top 10:2025, CWE Top 25 (2025), react.dev "You Might Not Need an Effect", arXiv 2601.21276 (AI agents' pull requests carry more redundant code). | `_shared/review-standards.md`; `_shared/review-brief.md` §1, §2; `pr-review/references/lenses.md` |
| RUN-REV-04 | A finding stays `probable` until this session checks it against the code; one that does not hold is dropped with a line of why. | A reviewer can be wrong; an unchecked finding would drive an unneeded change. | `_shared/review-brief.md` §1 |
| RUN-REV-05 | Critical and High findings are fixed and rechecked by one more round over the fix diff; Medium and Low ride along when cheap, else go to Not done. | The last round must have read the HEAD that ships. | `_shared/review-brief.md` §1; `bug-resolution/SKILL.md` step 19 |
| RUN-REV-06 | A Low found on the fix of a Low goes to Not done and is not fixed in this run. | A chain of cosmetic rounds would delay the ship sheet indefinitely. | `_shared/review-brief.md` §1 (Lows stop) |
| RUN-REV-07 | At most five rounds; a round with more Critical plus High than the one before, or a Critical or High still open at round five, stops and asks the owner. Each round prints `review: N/5`. | A review that gets worse is a design problem, not a review problem. | `_shared/review-brief.md` §1 |
| RUN-REV-08 | Final verification starts only after the last round has handed back, and names the HEAD that round read. A forced hand-back while a reviewer runs leaves the run waiting for the review, never at final verification. | A verification made before a review fix proves an older HEAD. | `_shared/review-brief.md` §1; `bug-resolution/SKILL.md` step 19 |

## Proving acceptance items

| Method | Proves | Supports at most |
|---|---|---|
| `unit` | one function or component, with fakes | confirmed |
| `integration` | several parts of one repository, no browser | confirmed |
| `e2e` | the behaviour in the running app, through a browser or the public API | confirmed |
| `regression N/N` | bug only: the reproduction, promoted, red at the base and green N of N at HEAD | confirmed |
| `capture` | a screenshot against a design frame | confirmed for what it shows |
| `measurement` | a number against a threshold | confirmed |
| `read` | code reading only | probable, never more |

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| RUN-VER-01 | Each acceptance item gets its proof method when it is written, and the go-ahead sheet shows the method beside the item. | The owner judges the proof on the sheet without opening another file. | `_shared/ac-verify.md` §1 |
| RUN-VER-02 | A criterion a user can observe in the UI is proved with an e2e spec; a weaker method for it is a deviation with its reason. | A unit test can pass while the screen still shows the old behaviour. | `_shared/ac-verify.md` §1a |
| RUN-VER-03 | Red first: the proof fails at the base on the assertion for the missing behaviour, not on a selector, a login or the environment. A proof that passes at the base proves nothing: it is rewritten, or the existing behaviour becomes a fact on the sheet. | Only a test that was red for the right reason shows the change made the difference. | `_shared/ac-verify.md` §1a |
| RUN-VER-04 | Green last: after the change and its review, every spec of the run passes once, in the final batch at HEAD (a bug's regression test keeps its N of N); an item that passes only sometimes is flaky and not confirmed. | One green run of a flaky spec proves nothing. | `_shared/ac-verify.md` §1a, §3 |
| RUN-VER-05 | With no UI runner bound, the sheet says "proof: unit + manual check" as a default; the row stays `probable: manual check pending` until the owner answers its manual-check item on the ship sheet. | The method is never dropped to unit silently, and only the owner can make the manual check. | `_shared/ac-verify.md` §1a, §4 |
| RUN-VER-06 | Before the first item, the stack serves HEAD (the SHA it serves is recorded) and one health probe passes; a probe failure is `X-ENV`, a rejected login `X-BLOCKED`, neither a failing item. | A browser run against a server started from another tree proves nothing about this change. | `_shared/ac-verify.md` §2 |
| RUN-VER-07 | A row's test reaches the state the row names: a loading, error or empty row needs a test that holds the app in that state. | A test that renders only the final state proves no transient state. | `_shared/ac-verify.md` §4 |
| RUN-VER-08 | A row proven before HEAD moved is stale and is rerun, or only the touched rows when the diff clearly cannot reach the others. | Met means confirmed at the HEAD that ships. | `_shared/ac-verify.md` §4 |
| RUN-VER-09 | A team AC verifier, when bound, is used through its adapter; a verdict it reached by reading code stays `probable`. | Only a check executed at HEAD confirms a row. | `_shared/ac-verify.md` §3 |

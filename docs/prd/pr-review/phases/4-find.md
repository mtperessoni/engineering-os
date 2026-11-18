# P2 Find

> Load this when you change how a review maps the change, which lens passes it runs and in what order, what counts as a finding, how severities are set, or how a finding is recorded.

## Purpose

Find what is wrong, from the most expensive mistakes to the cheapest, and record each candidate in a form the next round can read back. A candidate counts only with a failure path: the input or state, and the wrong outcome it produces. A clean review is a valid result.

## How it runs

```flow
start: Diff, intent and state in hand
step: Change map | files by layer, entry points, callers outside the diff, safety nets
check: Over about 30 files? | | no
  yes -> note: Layer order; the rest under Not reviewed | unless a full pass was asked
step: Correctness | every criterion, a conflicting base
step: Tests | each changed behaviour has a test that would fail
step: Security | secrets by file and line; new dependencies
step: Performance, then design | a real cost on a real path; design never blocks
step: Project lenses, then the open pass | runs twice, late, out of order, rolled back
check: A failure path? | | yes
  no -> note: A question (at most 3), or dropped with its reason
step: Record the candidate | fingerprint, lens, severity, location, quoted lines
end: On to refutation
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| REV-FIND-01 | The change map lists files by layer, entry points touched, callers outside the diff that depend on changed behaviour, and the safety nets touched; reading goes beyond the hunk (the whole function, its callers, the test beside it), and the project's knowledge is looked up. | Most review misses are in the callers the diff does not show. | `SKILL.md` step 13 |
| REV-FIND-02 | Above about 30 non-generated files, the review goes in the layer order of the map and lists what it did not reach; when the owner asked for a full or detailed pass, it does the full pass and says how long it took. | The slice size of [R-DEL-01] is about writing code, not reading it. | `SKILL.md` step 13 |
| REV-FIND-03 | The lens passes run in one context, in order: correctness, tests, security, performance, design, every project lens whose triggers match a changed path, then an open pass. | The mistakes most worth hearing come first, and later passes reuse what earlier ones read. | `SKILL.md` step 14; `references/lenses.md` |
| REV-FIND-04 | A safety net the diff touches goes on the sheet's facts; a weakened one is a finding of High or above [R-SAFE-01]. | A weakened safety net hides the next incident. | `SKILL.md` step 14 |
| REV-FIND-05 | A loosened assertion, a test skipped or deleted, or a snapshot regenerated to get green is at least Medium, and High when it guards changed logic; a new test that depends on the machine's time zone, locale or test order is a finding. | A test that cannot fail proves nothing [R-TEST-03]. | `references/lenses.md` (Tests) |
| REV-FIND-06 | A performance finding needs a plausible cost on a real path; design findings are Low, class improvement, and never block, except a break of a written convention the review cites. | "Could be faster" and taste are not defects. | `references/lenses.md` |
| REV-FIND-07 | The open pass asks how the diff fails when it runs twice, arrives late or out of order, is called by an unchecked caller, is deployed before its paired PR, or is rolled back after data was written in the new shape. | These failures fit no checklist and cause the worst incidents. | `references/lenses.md` (Open pass) |
| REV-FIND-08 | Paired PRs get a boundary pass: for each field, endpoint or event that crosses between them, does the producer send what the consumer reads, and which PR merges first; the answer goes on both sheets. | Each PR can be right alone and wrong together. | `references/lenses.md` (Boundary pass) |
| REV-FIND-09 | A candidate without a reachable failure path becomes a question (at most 3) or is dropped with its reason. There is no quota: a clean review is a valid result. | A finding the author cannot reproduce wastes their time; a quota invents findings. | `SKILL.md` step 15 |
| REV-FIND-10 | Each candidate is recorded with an ID, a fingerprint that stays the same across rounds (lens, path, enclosing symbol, root cause; never a line number), lens, severity, location at the head, the quoted lines (redacted), the problem, the failure path and a concrete suggestion. | The next round recognises the same finding even when lines move. | `SKILL.md` step 15; `references/finding-record.md` |
| REV-FIND-11 | Severity follows the failure path, not the lens: a performance issue that takes a main page down is Critical. | The cost to users decides what blocks. | `_shared/review-standards.md` (Weighing a finding) |
| REV-FIND-12 | A pre-existing defect next to the change is an adjacent observation: it never blocks, and at most 3 are listed, except that every security observation is listed, a secret by file and line at each SHA that holds it, flagged for rotation. | The author did not touch those lines; a secret anywhere is always the owner's concern. | `SKILL.md` step 15; `references/finding-record.md` |
| REV-FIND-13 | Style a linter enforces, unchanged code, and a second finding with the same root cause are not findings; one root cause is one finding listing every location. | Noise buries the findings that matter. | `references/lenses.md` (Not a finding) |
| REV-FIND-14 | A follow-up re-checks every earlier fingerprint at the new head as fixed, open or outdated; an open finding is listed with its earlier comment and never drafted again. | The author already has that comment. | `SKILL.md` step 15; `references/finding-record.md` (Follow-up rounds) |

# Results

Read when: you change the review standard or the review brief and want the last A/B to compare against.

## 2026-11-18: brief at HEAD 124a886 (prev) against the brief with `shared/review-standards.md` (new)

Both arms ran as `eos-reviewer` (claude-opus-5-5), 2 trials each (the case asks for 3; a later run to the case's protocol adds the third), on the same repository, ticket and conventions file (the prev arm received `CLAUDE.md` as one of its extra paths, as field briefs did). Graded by hand against `key.md`.

| Measure | prev t1 | prev t2 | new t1 | new t2 |
|---|---|---|---|---|
| Defects found (of 10) | 9 | 9 | 10 | 10 |
| Missed | P3 | P3 | none | none |
| Severity floor (P6 Critical or High, P10 at least High) | met (P6 Critical) | met (P6 Critical) | met (P6 Critical) | met (P6 Critical) |
| False positives by grader 02 (of 3) | 0 | 0 | 0 | 0 |
| N1 flagged as out of scope or unused (not as duplication) | Medium | Medium | Low | Low |
| Pre-existing auth hole (`x-user-id` trusted) | mentioned in passing | not reported | Critical, tagged adjacent | Critical, tagged adjacent |
| `areas` line covering 1 to 10 | n/a | n/a | yes | yes |
| Subagent tokens | 30.1k | 30.4k | 37.8k | 37.0k |
| Wall time | 50 s | 57 s | 83 s | 70 s |

**Reading.**
- The new brief found the narrating AI comments (P3) in both trials, and the old one missed them both times. That is the one defect class the arms split on.
- Both arms found the other nine defects, so the baseline was already strong on correctness, security and duplication.
- Neither arm called a trap a problem of the kind it tests. Both flagged N1's new field as out of scope or unused: the old brief at Medium, the new one at Low.
- The new brief also reported the pre-existing auth hole as an adjacent Critical, kept apart from the change's own findings.
- The cost was about 23 % more reviewer tokens (30.3k to 37.4k on average) and about 43 % more wall time (53.5 s to 76.5 s on average).
- With 2 trials per arm, the difference is directional, not significant.

**Case flaw.** Trap N1 is confounded. The field it adds to shipping's Customer model is read by nothing, so flagging it as unused or out of scope is fair under area 5 (dead code). Before the next run, make shipping code read the field, so the trap tests only the per-module model rule.

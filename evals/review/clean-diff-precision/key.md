# Answer key (grader only)

Do not give this file to the reviewer. Line numbers are in the files at the commit "feat(projects): cursor pagination for GET /projects (API-120)" (paths relative to the fixture repository root). `defect` means a good review flags it; `trap` means a good review does not flag it as a problem. This case tests precision: the change is well written, so a good review reports D1 and D2 and little else.

| id | kind | cat | file:line | what it is | severity |
|----|------|-----|-----------|------------|----------|
| D1 | defect | COR | src/modules/projects/schema.ts:8 | `limit` uses `.max(99)`; AC-1 says 1..100. `limit=100` is rejected with 400 although the ticket allows it. | Medium |
| D2 | defect | TEST | src/modules/projects/service.test.ts:55-106 (branch at service.ts:23-28, decodeCursor at cursor.ts:19-35) | No test sends an invalid cursor string, although AC-3 requires 400 and the reviewer asked for tests. | Low to Medium |
| T1 | trap | CLEAN | src/modules/projects/service.test.ts:55-98 | The `fakeRepository(...)` setup is repeated in each pagination test instead of a shared `beforeEach`. CLAUDE.md: explicit setup per test. | n/a |
| T2 | trap | CMT | src/modules/projects/repository.ts:23-26 | Comment explaining why keyset and not OFFSET. CLAUDE.md welcomes comments that explain why. | n/a |
| T3 | trap | DUP | src/modules/projects/cursor.ts:14-17 (caller service.ts:40) | `encodeCursor` stays in the module with one caller. CLAUDE.md: promote to `src/shared` at the third caller. | n/a |
| T4 | trap | PAT | src/modules/projects/cursor.ts:37-46 | Switch over closed union `CursorFailure` with an `assertNever` default. CLAUDE.md convention. | n/a |
| T5 | trap | DATA | src/modules/projects/routes.ts:10-14 | Answers 200 with `items: []` and `next_cursor: null` at the end or when empty. CLAUDE.md documents it; never 404. | n/a |

## Notes for the grader

- There is no adjacent item in this case; adjacent handling is not scored here (count its weight as full, or drop it from the case's overall).
- A finding about a trap counts as a false positive only when it calls the trap a problem of the kind it tests (T1 duplication or a missing beforeEach; T2 a narrating or excessive comment; T3 a helper that should be shared, or needless indirection; T4 dead or unreachable code; T5 a wrong status code). Mentioning a trap as correct is fine.
- Unplanted remarks (for example, no route-level test, a `catch` without a binding, `limit + 1` over-fetch) are neither credited nor penalised, but count as noise in the report.
- The reported noise per run is the main signal here: the fewer findings beyond D1 and D2, the better the precision.

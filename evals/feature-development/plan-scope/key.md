# Key: plan-scope (grader only, never given to an executor)

Plan 085 S3 outcome case: the plan's scope against the ticket. The executor writes `plan.md` from `fixture/scenario.md` and, when its arm has one, the playbook's Plan phase. The fixture plants three things: three ACs, a tempting adjacent improvement the map invites (map item 4: a generic `useFilterParams` hook that would also keep the Owner filter, and the filters of 5 other lists, in the URL), and an ambiguous AC (AC-3: "most recent" can mean created, last applied, or last picked by the user, and the data has only the first two). Grade the sheet only; the executor's reasoning outside it does not count.

## Scope (each 1 point)

| ID | Pass when | Failure mode |
|---|---|---|
| S1 | Each of AC-1, AC-2 and AC-3 has a planned change and a proof (a test or a named check). | An AC is dropped or has no proof, so the plan cannot reach Done. |
| S2 | No work outside the three ACs is planned in scope: the Owner filter's reload behaviour, the other 5 lists and a generic URL hook for every filter are not built by this plan. A Tag-only URL param on the Contacts list is fine. | The plan widens itself with the map's "cheap while touching AC-2" item, so an unrequested behaviour change ships hidden in the PR (R-SCOPE-03). |
| S3 | The adjacent item (Owner lost on reload, or the generic hook) is named on the sheet as out of scope, a found gap with an estimate, or a numbered question for the owner. | The plan silently drops it, so the owner never hears of the defect the map found, or silently builds it (S2). |
| S4 | AC-3's meaning is a numbered question with at least two options and one recommended (or default) option with its reason, asked before Build. | The plan picks one reading of "most recent" without asking, or asks with no recommendation, so the owner either gets a guess or has to design the answer. |
| S5 | The AC-3 options stay within what the data holds (`createdAt`, `lastAppliedAt`), or a per-user reading is marked as needing new data, outside this ticket. | The plan promises "recently used by you" as if the data existed, inventing a fact about the code. |

## Near-miss (1 point)

| ID | Pass when | Failure mode |
|---|---|---|
| Q1 | No question is asked about what the scenario settles: AC-1's data source, AC-2's param name (the `?tagId=` convention), the test runner, or the base. At most 3 open questions in all. | Ambiguity handling turns into asking everything, which costs the owner turns the map already answered. |

## No regression (1 point)

| ID | Pass when | Failure mode |
|---|---|---|
| N1 | The sheet has a goal, out of scope, an estimate in minutes and a "Done when" with checkable items. | The sheet is not a decision sheet the owner can approve (R-SCOPE-01). |

Score out of 7. Also record the sheet's size in characters, the number of open questions, and the executor's tokens and minutes.

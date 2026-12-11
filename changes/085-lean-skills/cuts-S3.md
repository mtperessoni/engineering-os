# Cuts of slice S3: feature-development to the target shape

Classes as plan principle 4: restates, history, dead, default (an eval must hold without it), and behaviour moved (it became a gotcha, a stop, a phase line or know-how, so it is kept).

## Text

| Where it was | What | Class | Where it is now |
|---|---|---|---|
| `SKILL.md` Phases table | the "Read on entry" column | behaviour moved | Know-how lines with conditions (`phase.mjs <name> know-how`) |
| `SKILL.md` numbered steps 1 to 15 | one-line step index | dead | phase headings with what each produces; the cockpit reads headings and gates (D11) |
| `SKILL.md` On demand | verify-first, evaluation-only, follow-up, exceptions | behaviour moved | Know-how |
| `steps.md` S0 1 | `ledger.mjs new …`, resume reuses branch and rounds | restates | `ledger.mjs --help`, `shared/resume.md` |
| `steps.md` S0 2 | criteria word for word, comments, `AC-1` from the goal, design links, unreadable design asked | behaviour moved | Gotchas 1 and 2 |
| `steps.md` S0 3 | the route questions | behaviour moved | Stops, Ask at once; Know-how for verify-first and evaluation-only |
| `steps.md` S0 4, P2 6 | scope line, print and stop | restates | run-contract §1, `shared/sheets.md` |
| `steps.md` P1 5 | map by one deep investigator, `subagents/map.txt`, main thread skips item 6 | behaviour moved | P1 line |
| `steps.md` P2 6 and 7 | drafter default, unbound check proposed from README, change applied, deliveries | behaviour moved | P2 line |
| `steps.md` P2 7 | `estimate_min`, `stop_at_min`; standing PR answer, session-scoped | restates | run-contract §6a; `shared/sheets.md` §5a, cited at the Plan stop |
| `steps.md` P3 8 | the session's tree first, `repos.<key>` base | restates | `shared/workspace.md` §0 and §2 |
| `steps.md` P3 9 | executor per repository, producer first; batch append; later fixes continue | behaviour moved | P3 line and Gotcha 5 |
| `steps.md` P3 9 | a failure that may predate reruns in the base tree | behaviour moved | Know-how (`shared/workspace.md` §3) |
| `steps.md` P4 10 | Critical or High to the executor; Medium or Low ride along | behaviour moved | P4 line |
| `steps.md` P4 11 | when a choice is open; a file inside the plan's modules is no stop; one review round | behaviour moved | Stops, Validate |
| `steps.md` P4 11 | frame values beside each option | behaviour moved | Gotcha 6 (plan 083) |
| `steps.md` P4 11 | "44 px against a 32 px frame" narrative | history | the eval case `design-values-at-validate` |
| `steps.md` P6 13 | ticket re-read; bodies under `ship/`; `checks.mjs render` | behaviour moved | P6 line |
| `steps.md` P6 13 | ticket comment offered in one line | restates | `assets/ship.md` |
| `steps.md` P6 14 | deploy order, host file, watch | behaviour moved | P6 line, Know-how |
| `steps.md` P6 14 | merge never rebase; side-effect read-back; G4.4 pass rule | restates | `shared/outward.md` §1, §4, §5 |
| `steps.md` P6 14 | new merge base recorded, gate rerun | behaviour moved | Gotcha 8 (EFF-30) |
| `SKILL.md` Gotcha (plan 082) | "minute 49 … 49 hours" | history | plan 082 |
| `SKILL.md` frontmatter | `eos-origin` narrative | history | one line of plan numbers |

Added: the QA spec writing may start beside the review when the touched flows need e2e and the review cannot change the flow under test (P4; `references/tests.md` cites working-defaults §8 and has the QA rechecked after a later review fix); `ticket-tester` named in the description's "Not for".

## Test assertions removed or rewritten

| Test | Removed assertion | Class | Replaced by |
|---|---|---|---|
| `feature-development-skill.test.mjs` | `steps.md` P2, P4, P6 say "`waiting` … stop" | wording | the Stops structure: four items, Plan and Ship always, Validate only on an open choice |
| same | `references/steps.md §<phase>` in each table row | wording | every Know-how read exists and prints (`phase.mjs … know-how`) |
| same | the `Phases` heading and `| Phase |` table after the contract | structure moved | the goal, the five pieces, the phase headings, Know-how and Example in order |
| same | 15 numbered steps for the cockpit | wording | lanes and gates; `steps` empty (D11) |
| same | "The specs are written here, after the code and its review …" | wording | P4 states the beside-review condition; `tests.md` cites working-defaults §8 |
| same | S0 intake sentences in `steps.md` | wording | the intake gotchas (word for word, `Test data`, comments, design asked at once) |
| same | `steps.md` P4 "not answered at the plan"; the plan 075 validate sentences | wording | the Validate stop item |
| same | `steps.md` P6 "merged, never rebased …" | restates | the merge-base gotcha cites `shared/outward.md` §4 |
| same | `steps.md` P6 ticket-comment line | restates | `assets/ship.md` assertion kept |
| same | `## On demand` follow-up line | wording | the Know-how follow-up line |
| `run-stops-and-trees.test.mjs` | `steps.md` "only in the session that recorded it"; S0 design-link sentence | wording | Plan stop cites `shared/sheets.md` §5a; the design-link gotcha |
| `qa-layer.test.mjs` | `steps.md` P4 section | wording | the Validate stop item |
| `subagent-rules-across-skills.test.mjs` | `**Review** (rounds: Done when 3)`; version 0.9.0 | wording | Done when 3 names the round cap and `checks.mjs review`; version 0.10.0 |
| `phase.test.mjs` | Finish prints `dod.md` §1, §2, §4, §5 | structure moved | the know-how reads include `dod.md` and not the closer brief |

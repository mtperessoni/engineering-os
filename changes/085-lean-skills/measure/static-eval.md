# Plan 085: static evaluation of the skills, 2026-12-11

Read when: you judge whether plan 085 made the skills better and lighter without running them, or redo this measure for a later release.

Two kinds of reading. The skills were not run; field rates are S9's.
- **Quality:** blind reviewers compared 208d949 (before plan 085) with cf0c6d2 (after it), in random X/Y order per playbook.
- **Weight:** byte counts of what a typical run reads, from the files and sections the text tells the model to read. The fixes after this evaluation are measured the same way.

## Quality: the new text wins every pair (probable)

| Pair | Preferred | Scores (old to new) |
|---|---|---|
| bug-resolution | new | goal 4→5, limits 3→5, freedom 2→3; must-survive behaviours visible in SKILL.md 5→8 of 8 |
| feature-development | new | freedom 2→3; others level |
| the other 13 | new in 13 of 13 | gains: an example, Know-how with triggers, descriptions that say what the skill produces |

Static counts, 15 playbooks:
- target shape (Done when, Hard limits, Gotchas, Stops, Know-how, Example): 0 → 15;
- phase tables: 15 → 0;
- descriptions that say what the skill produces: 0 → 11, all under 300 characters, all with "do not use";
- gotchas 63 → 93, 75 with an origin tag.

Defects the old text had, now fixed:
- doc-audit answered A/B/D inconsistently and lacked the full-suite bar;
- ticket-tester lacked the load-testing limit.

## Weight before the fixes: not lighter

| Measure | 208d949 | cf0c6d2 |
|---|---|---|
| Always-loaded rules | 10.1 KB, 30 rules | 6.4 KB, 16 rules |
| `run-contract.md` | 41.2 KB | 16.4 KB (detail moved to `run-records.md`, `run-setup.md`, `run-clock.md`) |
| All playbook text | 697 KB | 682 KB |
| `_shared/` | 273 KB | 279 KB |
| Typical bug run, reviewer's count | about 185 KB | about 190 KB |
| Typical feature run, reviewer's count | about 154 KB | about 150 KB |

Plan and EFF citations in runtime text went from 192 to 196. Regex assertions in `tools/playbooks` tests went from 738 to 803.

## Defects the review found in cf0c6d2, and what was done

| # | Defect | Done |
|---|---|---|
| 1 | The symptom-only reproducer brief was held only by a D13 warning | a refusal again (`ledger.mjs`, `briefWarnings`); tests in `tool-calls.test.mjs`, red at cf0c6d2 (3 of 16) and green after |
| 2 | bug-resolution read `ac-verify.md` whole (25 KB), `qa.md` whole, `reproduction.md` and `diagnosis.md` whole although their subagents read them | Know-how by section: `ac-verify` §1 and §4, `reproduction` §0 (with §5 and §7 on their triggers), `diagnosis` §0 (with §5); the main thread reads `qa.md` The tests contract and After the hunt only |
| 3 | `run-records.md` read whole before the first sheet; feature Know-how triggers contradicted `run-contract.md` §4e and §6a, through stub hops | §4b when the run starts, §4e only on a question. feature-development points to `run-records`, `run-clock` and `run-setup` directly; both read the contract's Contents (which file holds each §) and "Before the first sheet" |
| 4 | A bare `R-DEL-03` and an ambiguous "D13" in bug-resolution | fixed. `R-DEL-03` elsewhere is a defined alias (`rules/index.md`) |
| 5 | Two overlapping gotchas (rare or intermittent condition) | merged |
| 6 | Neither version capped the plan's questions (the plan-scope eval's Q1) | at most three, each with a default, none the ticket, map or code settles (SKILL.md Stops, `assets/plan.md`) |
| 7 | feature-development's SKILL.md did not state evidence labels | Done when item 5 |
| 8 | pr-feedback's description lost the merge-conflicts exclusion | restored |
| 9 | `sheets.md` §7 restated in prose what `checks.mjs labels` does | cut from 3,278 to 2,099 bytes. The review's comparison sentence by sentence put back the five rules the first cut lost |
| 10 | `hyper.md` pointed to `references/go-ahead-to-finish.md` with no owner; feature linked outside the installed folder | "bug-resolution's" added; `$EOS_CORE/...` form |

## Weight after the fixes

The files and sections a typical run reads, by the text: a red reproduction to Finish for bug, plan to Finish for feature. The lists and the script are in the session scratchpad; each row is a file or section's bytes.

| Playbook | cf0c6d2 | After | Change |
|---|---|---|---|
| bug-resolution | 210,233 | 151,612 | −28% |
| feature-development | 135,667 | 121,685 | −10% |

Both now also read `shared/items.md` when they write a sheet's items, on the round-2 review's finding; before, only the whole contract's §9 table named it.

- The 25% target holds for bug-resolution.
- It does not hold for feature-development. What it reads is mostly needed in full: `sheets.md`, `outward.md`, `dod.md`, `subagents.md`, `tests.md`, the workspace recipe and the QA briefs it renders. A further cut means cutting rules in shared files, which is its own delivery.

## Left as they are

- The 174 regex assertions in the two main skill tests stay. The S4 rewrite already made them pin structure and guards (the contract pieces, each limit's mechanism, the must-survive behaviours), not free wording, and cutting them would drop guards.
- The plan and EFF origin tags on gotchas stay. The research refresh kept them, because the build-to-delete rule needs to know where each gotcha came from.

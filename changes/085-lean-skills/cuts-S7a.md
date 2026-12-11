# Cuts of slice S7a: pr-review, pr-feedback, ticket-tester, start-work to the target shape

Classes as plan principle 4: restates, history, dead, default (an eval must hold without it), and behaviour moved (kept, now a gotcha, a stop, a phase line or know-how).

## Text

| Playbook | Where it was | What | Class | Where it is now |
|---|---|---|---|---|
| pr-review | `SKILL.md` numbered steps 0 to 21 under the phase headings | one-line step index | dead | phase headings with what each produces; the step IDs stay in the phase files, where the sheets' evidence IDs cite them |
| pr-review | `SKILL.md` phase table | "Read on entry" column | behaviour moved | Know-how lines with conditions |
| pr-review | `SKILL.md` Run | run folder; the owner reads three files | restates / moved | run-contract §1 and §4; the P3 line |
| pr-review | `SKILL.md` Run | several PRs, parallel readers, pairing PRs | behaviour moved | P2 line ("as wide as the project's width allows" for R-AGT-01, now a working default) |
| pr-review | `SKILL.md` Gotchas | "detail in the phase file", "(step n)" pointers | dead | origin tags; Know-how |
| pr-review | `SKILL.md` Exits | owner is the author; diff too large | behaviour moved | Gotcha 8; Know-how (exceptions line) |
| pr-review | `SKILL.md` Progress line | contract §6 at scope and PR end | behaviour moved | S0 line |
| pr-review | `SKILL.md` Stops | `stop_at_min` as an ask-at-once ([R-DEL-02]) | aligned | `X-BUDGET`: a progress line attended, a stop only autonomous or scheduled (working-defaults §1) |
| pr-review | frontmatter | `eos-origin` narrative | history | one line of plan numbers |
| ticket-tester | `SKILL.md` Steps 0 to 31 | step index | dead | phase lines; step IDs stay in the phase files |
| ticket-tester | `SKILL.md` phase table | "Read on entry" column | behaviour moved | Know-how lines with conditions (S0 still reads named contract parts) |
| ticket-tester | `SKILL.md` Phases paragraph | rows planned before results; red at base before proof; subagent split | behaviour moved | Gotchas 3, 4 and 6 |
| ticket-tester | `SKILL.md` Phases paragraph | "how many subagents is the run's call" | restates | outcome-contract §1 |
| ticket-tester | `SKILL.md` Stops | `stop_at_min` (`X-BUDGET`, [R-DEL-02]) as an ask-at-once | aligned | progress line attended, a stop only under `--hyper`, autonomous or scheduled; `X-REPEAT` kept as its own limit (a loop must end) |
| ticket-tester | `assets/plan-sheet.md`, `fix-sheet.md`, `final-sheet.md`, `references/example-final-sheet.md` | "the run stops at {stop_at_min}" | aligned | "1.5× at {stop_at_min}" (a stop only unattended) |
| ticket-tester | `references/fix-to-green.md` §4 | `stop_at_min` reopens the fix sheet | aligned | reopens it only unattended; a file outside the list or a safety net still reopens it |
| ticket-tester | frontmatter | `eos-origin` narrative | history | one line of plan numbers |
| pr-feedback | `SKILL.md` Phases table | "Read on entry" | behaviour moved | Know-how lines |
| pr-feedback | `SKILL.md` §1 steps 1 to 4 | numbered read steps | restates | one paragraph, same facts |
| pr-feedback | Gotcha "Stay light" | 54 minutes, 44.5M tokens narrative | history | tag (EFF-19) |
| pr-feedback | §2 bullet | a loosened test restored | behaviour moved | Gotcha 6 |
| pr-feedback | rule citations | [R-TEST-01], [R-DEL-03], [R-TEST-05] | restates | [R-PROOF-01], [R-SCOPE-03], `shared/browser-testing.md` know-how (D10) |
| pr-feedback | frontmatter | `eos-origin` narrative | history | one line |
| start-work | `SKILL.md` phase table | "nothing beyond this file" | dead | Know-how (`shared/hyper.md §5`) |
| start-work | §1 Load | the 2.5k budget reason | behaviour moved | Gotcha 4 |
| start-work | §2 Show, §3 Agree | two sections | restates | one section, same facts |
| start-work | frontmatter | `eos-origin` narrative | history | one line |

Added: a description that says what each produces and its neighbour ("Not for"); a Goal line; an Example of the hardest judgment in each.

Kept as know-how, not cut: the phase files of pr-review and ticket-tester (`references/phases/*`). They hold behaviour and the step IDs the sheets' evidence IDs and the ledger cite (`E-S0.7-estimate`, `E-P3.18-counts`), and briefs, evals and `tools/plugin/build.mjs` name their paths, so renaming them is its own change.

## The records drop list (`measure/records.md`) in the phase files

| Playbook | Where | Item | Done |
|---|---|---|---|
| pr-review | `p1-p3-find-refute.md` step 8 | a `step` line whose fact another record carries | dropped ("its own `step` line before P2") |
| pr-review | `p1-p3-find-refute.md` step 16 | a brief written apart from its append | the refuter brief is written in the dispatch's append call |
| pr-review | `p3-sheet.md` step 18 | a sheet written apart from its append | the sheet and summary are written in the G3.1 append's call |
| pr-review | `s0-start.md` step 6 | an evidence file apart from its append | `E-S0.6-estimate` goes in the scope line's append; the scope `step` line is kept, since `ledger.mjs` stamps `stop_at_min` from it |
| ticket-tester | `p1-plan.md` step 13, `p5-verdict.md` step 23, `p6-fix.md` step 25 | a sheet written apart from its append | each sheet and summary is written in the waiting gate's append call |
| both | all phase files | `-id.txt`, `mkdir`, the sheets' Answers-line Edit | none were prescribed |
| pr-review | `p3-sheet.md` `E-P3.18-counts` | reading `ledger.jsonl` back | kept and flagged: the sheet's Findings counts come from a command over a run file (Done when 3), and no other line carries them |
| ticket-tester | `p5-verdict.md` steps 22 and 24 | a standalone `checks.mjs` call | kept and flagged: `checks.mjs verdict` produces the verdict the gate line must state, and `checks.mjs outward` before each outward item is a hard limit's mechanism (R-OUT-01) |

## Test assertions removed or rewritten

| Test | Removed assertion | Class | Replaced by |
|---|---|---|---|
| `ticket-tester-skill.test.mjs` | steps 0 to 31 exactly, 32 of them | wording (count) | each step ID written once, and every step a sheet's evidence ID cites exists in a phase file |
| `ticket-tester-skill.test.mjs` | SKILL.md has a "Read on entry" column | wording | the Know-how lines declare reads, each path exists |
| `ticket-tester-skill.test.mjs` | the first five headings, Phases fifth; exact sentences in Done when | wording | Goal, then Done when, Hard limits, Gotchas, Stops; each proof bar names its tools; each limit names a mechanism or "Prose only"; each gotcha has an origin tag; gates in phase headings |
| `ticket-tester-skill.test.mjs` | exact sentences of the safety limits (outward, deployed write) | safety guard, kept (review F2, R-TEST-03) | structure checks: the R-OUT-01 limit names `checks.mjs outward`; the R-SAFE-01 limit says "never production" and `X-SAFETY` |
| `ticket-tester-skill.test.mjs` | (new) | guard | the budget is a stop only unattended, in SKILL.md, the sheets and the fix loop |
| `split-skills.test.mjs` | a phase's table row names its phase file | wording | the row, or the Know-how, names it, and the file exists |
| `text-folders-075.test.mjs` | the S0 table row reads named contract parts | wording | the same, or no Know-how line reads the whole contract |
| `subagent-rules-across-skills.test.mjs` | ticket-tester `eos-version: "0.12.0"` | version pin | `"0.13.0"` |

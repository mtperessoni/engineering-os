# Cuts of slice S7c: doc-audit, run-audit, alert-resolution, housekeeping, cron to the target shape

Classes as plan principle 4: restates, history, dead, default (an eval must hold without it), and behaviour moved (it became a gotcha, a stop, a phase line or know-how, so it is kept). No proof bar, hard limit or gate ID was removed: doc-audit keeps G1.1, G2.1, G3.1, G5.1 and G-DOD; run-audit keeps G1.1, G2.1, G3.1, `sheet: first-read` and G-DOD.

`measure/records.md` drop list: only its "every playbook" item applies here (no copy of a subagent's answer when the subagent wrote its own record). None of these playbooks copies one: run-audit's judges return their lines and the audit stores them as returned, which is the record, not a copy. Nothing dropped for it.

## Text

| Where it was | What | Class | Where it is now |
|---|---|---|---|
| doc-audit, run-audit `SKILL.md` | phase table with "Read on entry" | behaviour moved | Know-how lines with conditions (`phase.mjs <name> know-how`) |
| doc-audit `SKILL.md` | step index 0 to 13 under the phase headings | dead | one line per phase heading of what it produces; the cockpit reads headings and gates (D11) |
| doc-audit `references/phases/*.md` (5 files) | the steps of S0 to Finish | behaviour moved | `references/method.md` §1 to §6: scope table, checker and term-check commands, triage, document choice, reading at scale, confirmation, items and coverage, fix bookkeeping, recheck, DOD items, report, closing message; gate lines kept with "on fail" naming the work, not a step number |
| same | step numbers, "Read when step N" lines, "the steps below add only …" | dead | none |
| same | "read `shared/run-contract.md` by section …" (step 0) | restates | the Know-how line |
| same | `estimate` starting values (1 and 4 minutes per document) | behaviour moved | `references/method.md` §1 (the S2c runtime item with no home) |
| same | "a High judgment finding stays probable until its line is checked" | behaviour moved | Gotcha (plan 058) and `method.md` §3 |
| same | dirty-before in a shared tree | behaviour moved | Gotcha (plan 078) and `method.md` §5, §6 |
| doc-audit Exits | "Budget or context: `X-BUDGET`; P4 stops even mid-item" (a stop in every mode) | default | aligned with working-defaults §1 and `shared/exceptions.md`: an attended run says so on its progress line; P4 stops mid-item only when `X-BUDGET` stops the run (unattended mode or context) |
| doc-audit Exits | "Scope too large for one session: step 7" | behaviour moved | Exits: over about 40 documents, process and error documents first, the rest under Not checked |
| doc-audit Stops | answered items beyond one slice: stop at each slice end | behaviour moved | the Ship stop |
| doc-audit, run-audit, alert-resolution, housekeeping, cron frontmatter | `eos-origin` narratives (78 documents, 16 runs, commit hashes) | history | one line of plan numbers |
| run-audit `references/phases/*.md` (5 files) | the steps of S0 to Finish | behaviour moved | `references/method.md` §1 to §5 (run folder, period, code pass, outcomes, signals, sampling, judge dispatch, first read, labels, counts, scorecard, findings, sheet, calibration sample, case drafts, labels file, taxonomy, DOD items, report, closing message) |
| run-audit p2 | "at most two at a time, the width R-AGT-01 sets" | default | "within the parallel width the project's `overrides:` sets" (D5, working-defaults §3) |
| run-audit p2 | "(plan 083: 52 of 54)" | history | Gotcha "an unknown is drawn, not kept" (plan 083) |
| run-audit p3 | "so the owner's judgment is not anchored on the AI's" | behaviour moved | Gotcha (plan 040) |
| run-audit p1 | per project, never per developer; signals never enforced | behaviour moved | Gotcha (plans 070, 079) and `method.md` §2 |
| run-audit finish | "(R1-D5)" | history | none |
| run-audit `SKILL.md` | `[R-DEL-03]` on the first hard limit | restates | [R-SCOPE-03] |
| alert-resolution `SKILL.md` | phase table (Start, Processes, …, List) and P2 route table | behaviour moved | Know-how lines, one per route with the alert codes it covers; the "for you" codes in the P2 line |
| alert-resolution P1 | three numbered steps | dead | one P1 line |
| alert-resolution P2 | "never waiting for an answer between routes (EFF-13)" | behaviour moved | Gotcha (EFF-13) |
| alert-resolution | `[R-LEARN-01]`, `[R-CTX-01]` citations | restates | moved to working-defaults; the run note and the live-session limit stay |
| alert-resolution Gotchas | pointers to `references/*.md` inside gotchas | restates | the Know-how conditions ("before listing an unowned process", "before calling a tree merged") |
| housekeeping `SKILL.md` | one-row phase table "All … `shared/gates.md` (start)" | behaviour moved | Know-how line |
| housekeeping | "Default order" | behaviour moved | "Order", kept as the short ordered checklist the order validates (map, snapshot after the maps, sheet, clean with compress last) |
| housekeeping | commit tags `42d866a`, "(plan 071)", "(plan 022)" inside the tables | history | origin tags on the gotchas only |
| housekeeping | `[R-LEARN-01]` | restates | "the run note" |
| cron `SKILL.md` | one-row phase table | behaviour moved | Know-how lines (`shared/gates.md`, `references/hosts.md` with its conditions, the runner header) |
| cron intro | runner header and `hosts.md` read-when sentences | behaviour moved | Know-how |
| cron Gotchas | "(origin: the A1 run of 2026-11-09, 16 denials and no review; commit 404cf72)", "(plan 021, D2)", "(plan 058 slice 4a)" | history | `(run 2026-11-09)`, `(plan 021)` |

Added: a Goal line and an Example in each; a description that says what each produces and names its neighbour (`Not for`); run-audit's phase headings S0, P1 (G1.1), P2 (G2.1), P3 (G3.1), Finish, so the cockpit now draws lanes for it (it drew none: its phases were only table rows); cron's description names Engineering OS maintenance as not its job (owner memory: maintenance runs only on request).

## Test assertions removed or rewritten

| Test | Removed assertion | Class | Replaced by |
|---|---|---|---|
| `split-skills.test.mjs` | doc-audit's P1 and P2 rows name `references/phases/p1-p2-passes.md`, and the file exists | structure moved | the doc-audit lanes and gates in the same file (kept) and in `audit-and-machine-skills.test.mjs` |
| `text-folders-075.test.mjs` | doc-audit's S0 row reads named contract parts | structure moved | already handled in the file by its Know-how branch (no `shared/run-contract.md` read whole); no edit needed in this slice |

New: `tools/playbooks/audit-and-machine-skills.test.mjs`, structure and guards only: the frontmatter trigger with its neighbour, the contract pieces in order with Know-how and Example, each hard limit's mechanism named, every Know-how read on disk, no phase files, the stops (`ignores --hyper` for the three owner-run playbooks, G3.1 and the first read for the audits), the cockpit lanes and gates of both audits, and housekeeping's proof order, protected list and ten candidate classes.

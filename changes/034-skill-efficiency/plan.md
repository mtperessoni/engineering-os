# Plan 034: our skills spend less for the same result

Status: slice 1 committed (fe84b34); slice 2 in the tree. Size L: more than one slice. Owner yes: 2026-11-08, "Implemente as melhorias em todas as skills ... Melhore os processos se necessário", limited to the skills and processes inside this repository.

## Why

An audit of six stretches of real runs, measured from the transcripts of one project:

| Skill | Calls | Tokens | Active minutes |
|---|---:|---:|---:|
| bug-resolution, two runs | 154 and 181 | 40.4M and 42.3M | 67 and 76 |
| pr-feedback, one run of two PRs | 160 | 40.9M | 49 |
| ticket-tester, three runs | 157, 55 and 275 | 31.0M, 14.0M and 62.1M | 73, 33 and 120 |

What it found (probable unless marked; a call's class comes from its command):
- Tokens are calls times context: 200k to 290k on every call.
- In a ticket-tester run, proofs were 17 % to 26 % of the tokens. Reading code and documents, reading evidence back, sheets and records were most of the rest.
- Playbook documents were about 10 % of a run. Trimming them alone would not reach the goal.
- Late work on a long context: a continuation begun at 212k and a fix begun at 301k.
- Time went to a stack started in the foreground (4 to 10 minutes, confirmed), repeated proofs, and lint and typecheck run one after another.
- No version in use today has been measured: bug-resolution 0.6 and pr-feedback 0.5 came after these runs, and ticket-tester changed during them (confirmed).

## Goal

| Skill | Measured | Goal (probable) |
|---|---:|---:|
| bug-resolution | about 41M, 70 min | at most 20M, 40 min |
| pr-feedback | 41M, 49 min | at most 10M, 20 min |
| ticket-tester | 62M, 120 min | at most 30M, 60 min |

## Out of scope

- Anything outside this repository: a project's agent file and memory, its skills and agents, connectors, machine settings (compaction window, effort). The base context of a project session is 80k to 108k, against 54k here; it is reviewed later and sets how far the goals can go.
- The cockpit's cost view, which has its own open work. Its known errors: a run that never closes absorbs later sessions, and one with stale state loses its end.
- Cutting gates, evidence or the re-proof after a fix.

## Slices

**Slice 1 (the skills that have run).**
- Run contract §4b: output read once, documents read once, noisy work leaves the main thread, a fresh session. Workspace §3: one stack per commit.
- `ticket-tester` 0.8: an index with one file per phase; plan, proof and fix in subagents, the ledger kept by the main thread; lint and typecheck on the touched projects and all their importers, the whole repository on a root configuration change; base runs last.
- `bug-resolution`: the sheet files read at P3, not P1. `pr-feedback`: declares its reads.
- R-AGT-01 allows the `ticket-tester` subagents. EFF-21 to EFF-23.

**Slice 2 (the rest).** `pr-review` and `doc-audit` as indexes with phase files; `housekeeping`, `cron` and `start-work` declare their reads; the debt list empties. None of these has a measured run, so this slice applies the standard and claims no saving.

**Considered and dropped.** A verdict script: the matrix's IDs do not say a row's kind when a ticket's own criteria use dots, so a script would guess; the proof subagent returns counts instead and the main thread applies the table. Moving the first tree to the fix HEAD for the re-test: with no tree left at the anchor, a regression could read as pre-existing (review 1), so the re-test keeps its new tree.

## Done when

1. Every skill under `playbooks/` declares its reads, and the debt list in `tools/playbooks/budget.test.mjs` is empty.
2. `ticket-tester` runs its plan, proof and fix in subagents, and every one of its 32 steps is still written once (`tools/playbooks/ticket-tester-skill.test.mjs`).
3. The new cost rules are in the run contract and the efficiency page.
4. A real run of each of the three measured skills is measured against its goal, or stands here as not yet measured.

## Log

- 2026-11-08, slice 1: written. Not measured on a real run yet: a ticket-tester re-test at fixed commits needs a project's environment.
- 2026-11-08, review 1/5: nine High and four Medium fixed. A subagent's ledger lines go in a file, the main thread keeps the run's clock while it waits, the re-test no longer overwrites the baseline.
- 2026-11-08, review 2/5: three High and one Medium fixed. After a fix the verdict and G-GREEN read the checks at the fix HEAD; the base batch rewrites the matrix G-AC reads; an appended lines file is renamed, so no line goes in twice.
- 2026-11-08, review 3/5: one High and four Medium fixed. A failure in the re-test keeps its class, so an introduced failure left open still reads FAIL; a refused batch keeps its file; a second round copies the first's records before it writes.
- 2026-11-08, review 4/5: no Critical or High; the four cases of a failure left open read FAIL or PASS WITH NOTES as their records say. Two Mediums that could change a verdict fixed: every failing check has a classified row. Slice 1 ends here, not measured on a real run.
- 2026-11-09, slice 2, owner's go. A defect of fe84b34 found while starting it: the cockpit draws a run's lanes from the `## S0`/`## P<n>` headings and numbered lines of SKILL.md, and the new ticket-tester index had kept only S0, with every test green. Its headings are back, and `tools/playbooks/split-skills.test.mjs` holds each step of a split skill in the lane it had. `pr-review` and `doc-audit` split the same way, moved by script and checked line by line; `housekeeping` and `cron` read only contract §5. Debt list empty.
- 2026-11-09, slice 2 review 1/5: no Critical or High. Three Medium fixed: after a compaction a run reads `SKILL.md` again, a run resumed at any step finds the file that holds it, and a parallel reader is told where the redaction rule is. Left, Low: a resolver exit at step 1 stops with only contract §1 read; `docs/designs/playbook-references.md` has no phase-file rows, which is older than this plan; `check.mjs`'s `s0-load` counts only what SKILL.md's S0 names.

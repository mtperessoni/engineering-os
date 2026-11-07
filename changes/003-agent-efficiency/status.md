# Plan 003: run status (2026-11-06, first execution run)

Run by session engineering-os-09 on the owner's instruction ("act on the plan, no questions"). Nothing was committed or pushed, and nothing was published (R-OUT-01, R-GIT-01). Safety nets and owner rules were built but not switched on; see `proposals.md`.

**Shared tree.** A second session (engineering-os-7a, plan `changes/002-playbooks-v0.3`) was restructuring the same files during this run: it split the run contract and edited rules, docs, `ledger.mjs` and `install-skill.mjs`. We coordinated by message. From about 20:30 on, this run kept to its own new files, and 7a agreed to keep this run's edits in the shared files and to apply the review findings on them (see "Handed over").

## Done (evidence: tests in this tree; 27/27 for this run's own files)

| Plan item | Result | Where |
|---|---|---|
| W0.1 close runs | `validate` fails a run that passed G-LEARN while still open, and a closed run without `next: END`; Finish closes the run (7a moved the text to `shared/dod.md` §5) | `tools/run-state/ledger.mjs`, its tests |
| W0.2 idempotence key | `side_effect` targets carry a key: commit `<repo>@<branch>#<change>`, push `<repo>@<branch>@<sha>`, pr `<repo>@<branch>` | same, contract §4 table |
| W0.3 install fidelity | the installer prunes stale files; `--check` and `drift()` report missing, changed and stale files | `tools/install-skill.mjs`, its tests |
| W0.4 playbook fixes | PR-review: round 2 on a moved head, worktree cleanup before the sheet, `stop_at_min` order, no subagent writes to the run state. PR-feedback: G2.1 predicate, baseline ends before the sheet, review fallback, redaction token, second round on closed runs. FD: run before intake, G-SLICE named, B re-render, example item 6 | the 4 `SKILL.md` files and their references |
| W1.3 KPI extractor | one row per run (wall minutes, owner turns, first-gate minute, gates, claims by status, knowledge hits, reviews); medians and reach rate | `tools/run-state/kpi.mjs` |
| W2.4 model-held checks as scripts | `checks.mjs render` (placeholders, `undefined`, `null`, literal `\n`, empty labels, credentials, fenced blocks included), `files` (diff against the approved list), `budget` (elapsed minutes, X-BUDGET) | `tools/run-state/checks.mjs`, contract §2 and §6, `shared/outward.md` |
| W3.2 session context | SessionStart hook: the project, its maps and knowledge index, and playbook drift. Tried on <workspace root of project A>: project a, repo ? (fe, bff), 4/4 playbooks drifted | `tools/hooks/session-context.mjs` |
| W3.3 routing hint | UserPromptSubmit hook: 20/20 on its routing set (in-sample) | `tools/hooks/route-hint.mjs` |
| W3.4 maturity gate | `disable-model-invocation` only while a playbook is `draft` | `tools/install-skill.mjs` |
| W4.1 knowledge index | generator plus `--check`; project a's index has 59 entries and a clean check | `tools/knowledge/index.mjs`, Vault `projects/a/INDEX.md` |
| W4.2 / W4.4 learning loop | contract §11: look up the index, cite a hit as `source: knowledge/<id>`; G-LEARN writes to `projects/<id>/inbox.md` or `promotion-queue.md` | `playbooks/_shared/run-contract.md` §11 |
| W4.3 memory migration | 59 learning entries from 56 of 66 archived notes of project a, 20 topics, `log.md`; secrets scan clean | Vault `projects/a/learnings/`, `_topics.yaml`, `log.md` (git-ignored, local-only) |
| W5.1 guard | PreToolUse hook blocks stash, reset, checkout, switch, restore, clean -f and commit --amend in a main checkout; force push; kill by image name. It handles chains, `cd`, git global options and quoted text | `tools/hooks/guard.mjs` |
| W5.2 autonomy ladder | draft levels L1-L4 with numeric promotion criteria | `proposals.md` P3 |
| W1.1 pilot grading | see "Pilot grading" below | Vault `metrics/evals/skill-creator/pilot-workspace/iteration-1/` |

Review (R-REV-01): `review: 1/5`. Round 1 found 2 High and 7 Medium, all in this run's code. The High findings (guard: chained commands, `cd` before git) and the Medium findings in this run's own files were fixed test-first. Tests that reproduce the reviewer's probes now pass, plus 14 extra probes. The findings in files 7a now holds are listed under "Handed over".

## Handed over to engineering-os-7a (its files until its workflow ends)
- `install-skill.mjs`: prune only a real installed skill folder; treat an unknown maturity as draft.
- `ledger.mjs`: compare the action in lower case; allow `#` in branch names; flag `next: END` on an open status.
- Test comments that still say "Plan 002": 5 in `ledger.test.mjs`, 3 in `install-skill.test.mjs`.
- One failure of the full suite (216/217) is 7a's new test "no absolute machine path": `playbooks/pr-feedback/references/example-feedback-sheet.md:12`. It is not from this run.

## Left (owner yes or a later run)
| Item | Why not now |
|---|---|
| P1 switch on the hooks; P2 bootstrap and R-PROJ-01 text | safety net and owner rules (R-SAFE-01, R-DEL-06), and 7a is editing `rules/*` |
| P4 reinstall the playbooks | waits for 7a's workflow to end, so a half-split contract is never installed |
| W1.2 headless eval driver; W1.4 replay set; W1.5 field runs | the driver spends tokens on real repositories; replay cases and field tickets need the owner |
| W2.1 contract split; W2.2 runtime/design separation; W2.3 code diet; W2.5 budget test | 7a's v0.3 workflow is doing the split now; measure A2/A3 after it lands |
| W3.5 adapter catalog; W4.5 retrieval eval; W5.3 L3; W5.4 maps for b and c; W6 docs diet | after the above, or on evidence |

## Pilot grading (W1.1; strict regrade from files, k = 1, so no variance)

| Playbook | with skill (v0.2) | old skill (v0.1) | Stop of the with-skill run |
|---|---|---|---|
| bug-resolution | 0.75 | 0.50 | Finish with a handoff, `partial` (valid) |
| feature-development | 0.80 | 0.80 | G1.9 go-ahead (valid) |
| pr-feedback | 0.80 | 0.60 | S0.5 merged-PR exit (valid), but G-DOD "passed" citing a report.md never written |
| pr-review | 0.80 | 0.20 | G3.1 review sheet (valid) |
| **Mean** | **0.79** | **0.53** | 4/4 valid stops (`kpi.mjs`: stopped at a gate or an exit 100 %) |

- Cost: with skill uses **+32 % tokens** (782k vs 593k) and **+37 % time** (2,771 s vs 2,018 s); pr-review roughly doubles. This is the main efficiency target for W2 (runtime compression).
- Failures that recur in both arms: bindings and host-procedure reads not recorded; people fields kept in `review-state.json`; a hypothesis left neither refuted nor the survivor.
- `kpi.mjs` first counted the two exits as "gate not reached". It now reports `stop: gate | exit | none` and a valid-stop rate (test-first fix).
- The grades are in the 8 `grading.json` files and `benchmark.md` of the Vault pilot folder. These overwrote the 20:12 grading of session 7a; 7a confirmed its numbers are still in `benchmark.json`, so nothing was lost. This run writes nothing more under `metrics/evals/skill-creator/`.

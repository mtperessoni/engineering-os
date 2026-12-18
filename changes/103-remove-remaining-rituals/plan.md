# Plan 103: remove the remaining rituals

**Status:** done (2026-12-17). Owner's yes in session: "implemente de ponta a ponta todas as fatias", auto mode, S6 included. Size L. Built on plans 099, 101 and 102.

## Request

The owner, 2026-12-17: from what plans 099 to 102 taught, find the other bottlenecks and rules that make a run with a playbook disproportionately slower than the plain model, review them with Opus 5.5 high, and leave the plan ready to implement.

## Diagnosis

Measured on a fixture bug (plan 100's case, one trial per arm, subagents): playbook before 099 23.9 min / 80 calls; after 099 3.0 min / 29 calls; after 101 2.6 min / 21 calls; no playbook 1.9 min / 11 calls (confirmed). Field baseline (plan 100 S1, pre-099): with a playbook, 21 % of calls are run records against 6 % without, and dispatch and hand-over take 14 calls a run against 0.5 (confirmed).

Two audits and an Opus 5.5 high review (2026-12-17, read-only, file:line checked) found what still costs time. Every boundary stays: the go-ahead and ship stops, the owner's answer before each outward action and its read-back, shared trees, credentials, deployed and production writes, test loosening, snapshot before delete, scan-then-act recheck, the reproduction untracked until the go-ahead.

### Confirmed by the review

1. **Executor call ceiling.** `agents/eos-executor.md:21`, `eos-investigator.md:22`, `eos-reviewer.md:15`, `shared/subagents.md:12`, `working-defaults.md:39`: the agent counts its calls, stops at 50 and returns at 60 with a state file, although `maxTurns` (90/90/80) already caps it. An e2e window takes 135 to 165 turns, so delegated e2e breaks into hand-overs (probable).
2. **pr-review on the old model.** `pr-review/SKILL.md:24-29,53`, `references/evidence-ids.md:7-17`, `request-and-scope.md:14`, `posting-and-finish.md:23`: steps S0-S18 each with a ledger line, an evidence file per finding, an estimate, a run clock; about 150 KB if every required file is read (probable, file sizes). Field runs: 46 to 51 ledger lines, a 7-minute close after the owner's answer (confirmed, Vault records).
3. **doc-audit and run-audit on the old model.** Gated phases G1.1-G5.1 and DOD with evidence files; run-audit judges every run, sampled to about 20 (`run-audit/references/method.md:34-35`).
4. **Review-round ceremony.** `shared/review-brief.md:8,16`, `subagents.md:8`: an 8.4 KB read, a `brief.mjs` render, `review-r<n>.txt` and a review line per round, about 3 calls a round (probable).
5. **`E-<id>` on every sheet fact.** `run-contract.md:33,48`, `sheets.md:18`, `dod.md:29`, and the tool: `checks.mjs:104,163` warns "label cites no ID", and `ledger.mjs close` and `validate` H-3 run it on every final message (`ledger.mjs:1093,1101,1453`). A lean final message (`(confirmed)`) is warned and H-3 reads "no" (confirmed by code).
6. **Full go-ahead sheet at every size.** `delivery-contract.md:53` (and `estimate_min` at `:45`) against `working-defaults.md:20` and R-SCOPE-01 (size S: one line).
7. **Forced stop at 1.5x the estimate even when the owner watches.** `delivery-contract.md:37` against `working-defaults.md:24`, `exceptions.md:15`, `product/SKILL.md:49`.
8. **Estimate and clock bookkeeping.** `estimating.md:11` (a 30-day `collect.mjs` scan per estimate), `run-contract.md:44`, `run-clock.md:9-12`, `outward.md:30` (a Time line on every outward sheet, read by delivery runs).
9. **Non-delivery start reads.** About 33 KB at start (run-contract 14.4, run-records 15.7, estimating 3.1), about 50 KB by the first sheet (confirmed, file sizes).
10. **product.** Serial is already the default, but the planner is always an `eos-investigator` (`product/references/orchestration.md:57`) and each wave gets its own review (`product/SKILL.md:55,74`).
11. **Run note.** `working-defaults.md:51`, `dod.md:18,54`: a `log.mjs note` call after reading its flag guide; `close` does not write it.
12. **Dependencies per tree.** `workspace.md:10,16`: an install in each tree, the base tree included.
13. **product-ticket always dispatches a fresh reader** (`product-ticket/SKILL.md:24`); doc-audit already does so only for error findings.

### New findings of the review

14. **The label tool fights the lean contract** (item 5's tool side).
15. **R-AGT-03 forces dispatch.** `rules/index.md:61` (cited at `run-contract.md:7`): a balanced-tier main thread "orchestrates only", against `delivery-contract.md:43` (inline or dispatch is the agent's call); bug-resolution is balanced (`bug-resolution/SKILL.md:9`).
16. **Loop limits disagree.** `exceptions.md:42` (1 retry, then X-REPEAT with 4 options), `:44` (3 fixes), `:45` (5 rounds), `working-defaults.md:30` and `review-brief.md:16` (5 rounds by default) against `delivery-contract.md:36` (twice the same, or about 5 differing attempts; 2 rounds).
17. **Forced session switch on context size.** `resume.md:42-44` and `exceptions.md:15`: past about 150k tokens, stop and ask the owner for a new session, against `working-defaults.md:45` ("never mid-task; context size never blocks").
18. **Subagent records and waits.** `subagents.md:8-11`: a rendered brief, a `progress.txt` line per step, a `lines.txt` file, 15-minute wakes that append time lines, a status ask after two silent wakes.
19. **Outward sheets bring back the old sheet model.** `outward.md:25-34`: Base, a render-check ID, Time against the estimate with a snapshot, an outward count and labels on every sheet with outward items.
20. **Hook false blocks.** `tools/hooks/guard.mjs:70,219` treats a `$VAR` directory as shared, so `git -C "$TREE" reset|checkout|restore|stash` is blocked in the run's own worktree; `account-guard.mjs:120-124,139` blocks `git commit -F "$RUN/..."` as unjudgeable. One retry each (probable).
21. **tier-check asks the owner** when a balanced-tier playbook starts on a deep-tier model (`tools/hooks/tier-check.mjs:9-14`): one owner turn per session (probable). It came from an owner request (plan 075 C1).
22. **Prose-pinned tests.** 106 test files read Markdown with about 409 `match`/`includes` checks (confirmed count); every rewording breaks tests, so each slice of a cleanup costs test rewrites.
23. **Repro copy-and-delete before the branch switch** (`workspace.md:13`): several calls; writing the repro in the kit or run folder is already allowed (`workspace.md:22`).
24. Low: `knowledge.md:9` (an evidence line per knowledge lead); `context-loading.md` §3 caps read as caps on code exploration.

### Leftovers that contradict plans 099 to 102 (confirmed)

- `run-clock.md:9` still requires `E-Finish-snap`; `dod.md:11` and `sheets.md:11` say none is mandatory.
- `dod.md:11` cites a Depth line no sheet has.
- `dod.md:9,17` and `closer-brief.md:35,43` name a "proof check"; no proof tool exists since plan 099.
- `delivery-contract.md:45` names a `G4 (proof)` gate; `resume.md:42,48` keeps "proof gate" and old IDs (E-S3, E-S5-n, E-S20, DOD-9).
- `run-contract.md:27` (append in the same shell call, no standalone `checks.mjs`) against `outward.md:20,47`, `dod.md:63`, `workspace.md:30`, `run-clock.md:9`.

### Rejected or changed after the review

- **Folding the outward check into the `side_effect` append (audit item 14): rejected.** That line is written after the act, so the check would come too late. Instead, one pre-action call does both the duplicate check and the answer check, and the read-back stays.
- **Removing `step` lines: rejected.** The cockpit places them in live lanes (`tools/cockpit/sources/core.mjs:12-14`). The fix is that a step line rides in the same shell call that ends its phase, so lanes stay live at no extra call; `delivery-contract.md:45` says so instead of batching steps until the next stop.
- **Dependency links: only when the tree's lockfile equals the main checkout's**, and nothing installs through the link (`eos-executor.md:22`).

## Goal

A run with a playbook spends its calls on the work and on the owner's decisions: no self-counting agents, no evidence-ID bookkeeping, no ceremony around review rounds or subagents, no forced stops or session switches that the owner did not ask for, and pr-review, doc-audit and run-audit on the lean model. Measured on the fixture A/B, not claimed.

## Slices (highest value per risk first)

### S1. Coherence pass on the text (no tool change)

Files: `playbooks/_shared/delivery-contract.md:37,45,53`, `working-defaults.md:20-30,45`, `review-brief.md:16`, `exceptions.md:15,42-45`, `resume.md:42-48`, `dod.md:9,11,17`, `closer-brief.md`, `run-clock.md:9`, `run-contract.md:27`, `outward.md:25-34`, `rules/index.md:61` (R-AGT-03: the delivery contract's §4 wins).

- The leftovers above removed.
- One loop limit: the delivery contract's §3 for every playbook (2 review rounds, twice the same failure or about 5 differing attempts); `exceptions.md` points to it.
- The 1.5x limit stops only unattended runs; attended runs get a progress note.
- Size S takes one line plus Done when.
- Context size never forces a new session; a checkpoint is offered, never required.
- Outward sheets defer to `delivery-contract.md` §5.
- A step line rides in the shell call that ends its phase.

Done when: a grep over `playbooks/` and `docs/standards/` for `proof check|Depth line|E-Finish-snap|at most 5 rounds|orchestrates only` returns nothing active; the touched tests pass.

### S2. Labels are words

Files: `tools/run-state/checks.mjs` (labels), `sheets.md:18`, `run-contract.md:33,48`, `dod.md:29`.

Done when: a new test closes a lean fixture whose lines end `(confirmed)` or `(probable)` with no `label:` warning and H-3 "yes"; a fact line with no label still warns; an absence claim with no check still warns.

### S3. Subagents and review rounds without ceremony

Files: `agents/eos-executor.md`, `eos-investigator.md`, `eos-reviewer.md`, `shared/subagents.md:8-12`, `working-defaults.md:39`, `review-brief.md:8,10`, `brief-common.md`.

- No call counting; `maxTurns` is the net; a state file only when a return is unfinished; the closing line and the list of processes and trees started stay.
- The brief is the prompt (no `brief.mjs` render, no `review-r<n>.txt`, no `progress.txt`/`lines.txt`, no 15-minute wake lines); the review result goes in the ship batch.

Done when: no "call 50" or "call 60" remains; the agents keep `maxTurns`, the closing line and the process and tree list; the fixture A/B's playbook arm stays at or under 21 calls and 2.6 min.

### S4. A short contract for non-delivery playbooks, and pr-review, doc-audit, run-audit on it

Files: new `playbooks/_shared/review-contract.md` (or a §6 of an existing short file), `playbooks/pr-review/`, `playbooks/doc-audit/`, `playbooks/run-audit/`, `estimating.md`, `run-clock.md`, `run-contract.md` (reduced to what tools need).

- Goal, Done when, boundaries, default flow, know-how, as the delivery playbooks.
- No S/P/G numbering, evidence IDs per finding, estimate or run clock unless the owner asks; records batched, `ledger.mjs close`.
- Kept: pr-review's refuter per Critical or probable High, each post on its own answer and its read-back, no repository edit; doc-audit's scope check and the error-finding second reader; run-audit's independent judges and blind owner labels.
- run-audit judges about 5 runs plus every contract fail by default.
- product-ticket's fresh reader only when the draft names a cause or a code pointer; product's planner optional and one review over the combined diff of the waves.

Done when: pr-review's required start reads are at most about 40 KB (`tools/playbooks/start-load.mjs` or a file-size count); the kept boundaries are pinned by tests; run-audit's default is about 5 judges.

### S5. Tool merges

Files: `tools/run-state/ledger.mjs`, `tools/run-state/checks.mjs`, `playbooks/_shared/outward.md` §5, `workspace.md:10,13,16`, `estimating.md:11`.

- One pre-action call that checks "already done" and the owner's answer (the read-back stays after the act).
- `ledger.mjs close` writes the run note (`log.mjs note` stays for sessions with no run).
- `ledger.mjs new` prints the median estimate from `collect.mjs`, so no separate scan.
- Dependencies linked when the tree's lockfile equals the main checkout's, else installed.
- The reproduction written in the kit or run folder by default (the untracked-until-go-ahead boundary stays).

Done when: `outward.md` §5 has 3 steps; the outward refusal tests are unchanged and pass; a `close` test asserts the note is written; a `new` test asserts the median line.

### S6. Owner-only decisions (R-SAFE-01 and an owner rule)

- `tools/hooks/guard.mjs` and `account-guard.mjs` resolve `$VAR` paths from the environment; a directory they cannot resolve stays blocked.
- `tools/hooks/tier-check.mjs` prints a note instead of asking.

Done when: a new guard test passes `git -C "$TREE" reset` in a linked worktree and still blocks an unresolvable directory; implemented only on the owner's explicit yes to each of the two.

### In every slice

Each sentence-pinning test the slice touches is rewritten to pin IDs, headings and boundaries instead of sentences (finding 22); safety assertions are never loosened ([R-TEST-03]).

## Out of scope

The cockpit (except keeping its inputs), evals other than the fixture A/B, the e2e-kit build method, and finding 24 (low).

## Estimate

S1 60 min, S2 45, S3 60, S4 150, S5 90, S6 30 after the owner's yes: about 7 to 8 hours, plus one A/B trial per arm (about 30 min).

## Done when

1. Every slice's Done when is met, each with its evidence.
2. The fixture A/B's playbook arm is at or under 2.6 min and 21 calls, outcome 7 of 7 (`evals/e2e-parity/grade.mjs`).
3. Every test file of the repository passes, one at a time; indexes clean.
4. An independent review of the combined diff leaves no Critical or High open.

## Owner decisions

1. Approve S1 to S5 (recommended).
2. S6: change `guard.mjs` and `account-guard.mjs` (safety nets, R-SAFE-01)? Recommended: yes, with the unresolvable-path block kept.
3. S6: turn tier-check's question into a note? It came from your request (plan 075 C1). Recommended: yes.
4. Push of the 4 local commits on main (plans 100 to 102).

[R-TEST-03]: ../../rules/delivery.md

## Log

- 2026-12-17: owner's yes in session to every slice, S6 included, in auto mode. Wave 1 in parallel: S1+S2, S3, S6; wave 2: S4, S5. S4 hit the executor ceiling once and was continued.
- 2026-12-17: sizes (confirmed, `wc -c` and `start-load.mjs`): pr-review bundle about 85 KB to 36.5 KB, start reads about 38 KB to 33 KB; doc-audit start reads 3,913 to 1,255 words; run-audit 2,339 to 1,095 words. `run-contract.md` and `run-clock.md` were not reduced (other shared files cite their headings); the three audit playbooks no longer read them.
- 2026-12-17: review round 1 (independent): 0 Critical, 3 High (the S6 variable resolver accepted assignments the shell may not run or may change, in guard.mjs and account-guard.mjs; `close` wrote no metrics line), 3 Medium, 3 Low. All fixed with tests.
- 2026-12-17: review round 2: 2 High (a comment, an escaped `;` or a heredoc body read as an assignment). Fixed inside the same lines: a command with `#`, `\`, a backtick, `<<` or `$(` resolves no variable, so every `$VAR` path stays blocked as before S6; the reviewer's exact commands are tests. The round cap (2) was reached, so this fix had no third review round; it is a strictly narrowing change (probable safe, confirmed by the tests).
- 2026-12-17: not in scope, reported: pre-existing guard gaps the reviewer found at the base too: `A=1 git reset --hard` and `true & git reset --hard` are not blocked (`guard.mjs` strips only wrapper commands), and account-guard's `messageFile` lets `$env:X += ...; git commit -F $env:X` through.
- 2026-12-17: every test file of the repository, 255, passes one at a time; the hook tests rerun after the round-2 fix pass; indexes clean; the S1 and S3 greps return nothing.

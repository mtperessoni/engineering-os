# Plan 060: checks that hold, and a learning loop that measures

Status: approved 2026-11-18 ("De acordo, pode seguir em frente"), on the recommended option of D1 to D4 and delivery mode A; delivery 1 done. Written by `engineering-os-24` from run-audit r4 at the owner's request ("Baseado nisso, crie um plano de melhorias em cima dos seus achados"). The audit's records stay in the audited project's Vault (`tickets/run-audit/runs/run-audit-r4/`: `sheets/findings.md`, `evidence/p2-summary.txt`, `evidence/repro-stop.txt`, `work/loops-audit.md`, `work/learning-loop.md`); this plan names no project, ticket or term (R-PROJ-01).

## Why

Run-audit r4 judged 11 runs of 2026-11-13 to 2026-11-17, before plans 056 to 059 landed (2026-11-18), so it measured plan 051.

| Measure (bug-resolution) | r3 week | r4 | Label |
|---|---|---|---|
| Runs with a contract fail | 21% (4 of 19) | 60% (6 of 10) | confirmed, E-P1 |
| Judges' J1 to J8 pass rate | 77% (113 of 147) | 40% (31 of 78) | probable, E-P2 (uncalibrated; one run judged by both audits agreed on 6 of 7) |
| "Confirmed" a record does not show (C4) | 3 of r3's last 8 | 9 of 11 | probable, E-P3 |
| Owner decision taken by the agent (C1) | 1 of 8 | 7 of 11 | probable, E-P3 |
| Outward action without its answer (C18) | not counted | 4 of 11 | confirmed and probable |
| No reproduction, yet no stop at G-REPRO | 0 seen | 2 of 5 such runs | confirmed, E-P2-repro-correction-2 |
| Peak context, median | 361k | 237k | confirmed, E-P1-metrics |

**The pattern.** Plan 051 changed playbook text, and the categories it aimed at went up. Plan 050 fixed bindings by code, and its category went to 0. Rules held where a tool refuses the wrong record; they did not hold where only the text asks. So each finding below becomes a refusal in `ledger.mjs` or `checks.mjs` at the moment the wrong record is written, with its red test first, not a new paragraph.

**Already closed, not redone here:**
- G1 passing on the reporter's files: since plan 056, `ledger.mjs` refuses a G1 pass unless `checks.mjs g1` finds every STEP and OBS covered by a line of the spec in `evidence/repro/`.
- Reproduction fidelity (wrong screen, substituted precondition, circular input, pre-solved brief: 6 of 6 red-G1 runs): plan 056's coverage table and fidelity judge. Watched at r5 (Out of scope).
- R-GIT-01 in a shared tree: `tools/hooks/guard.mjs` already refuses stash, reset, checkout, switch, restore, clean -f and amend in a main checkout. It is not wired into the owner's settings, so a run committed and ran `reset --hard` in a shared main checkout. Wiring it is a safety-net change (R-SAFE-01): decision D4.

## Goals

1. An outward action the owner did not ask for is refused when it is recorded, hyper included.
2. An owner answer is the owner's words, checked against the session transcript, and hyper starts only from words that ask for it.
3. A line labelled `confirmed` about a cause, a reproduction or "no deviation" needs the record that shows it.
4. Every playbook has a time budget from its scope line, and every cap a playbook cites matches its rule.
5. Each change of this plan ships with the red-then-green run of its check, and the next audit measures whether it held.

## Slices

Three deliveries (R-DEL-01), one PR each unless the owner says otherwise; each test written and run red first (R-TEST-01).

### Delivery 1: the owner's word (slices 1 and 2, about 105 min)

**Slice 1: outward actions need their answer, checked before they run (finding 5; finding 1 in part).**
- One exported list of outward actions (the contract's: push, PR, comment, reply, resolve, re-request, description, upload, verdict) and the two hyper covers (push, PR, `_shared/hyper.md` §3).
- A pre-check the outward step calls before acting: `checks.mjs outward <run> --action <a> --answer <sheet>/<item>` exits 1 unless the action is push or PR under a hyper mode line, or `<sheet>/<item>` is an owner answer line (`ownerAnswerLines`: not standing, not assumed). `_shared/outward.md` calls it before each action; the `side_effect` line written after the action carries the same `answer` field.
- `validate` fails, not `append` refuses, a `side_effect` of an action hyper does not cover with no `answer` resolving to an owner answer line: refusing the record after the action would only leave it unrecorded (R-ART-01).
- Already held, not redone: a G2 pass with neither G1 nor an owner G-REPRO answer is refused since plan 056 (`fidelityRefusal`), so a bug-resolution push without a reproduction can only come from a run that keeps no ledger: decision D1.
- Grader: `checks.test.mjs` and `ledger.test.mjs`: a comment under hyper with no answer exits 1 and fails validate; a comment after an owner answer passes; a push under hyper passes.
- Files: `tools/run-state/checks.mjs`, `tools/run-state/ledger.mjs`, their tests, `playbooks/_shared/outward.md`, `playbooks/_shared/hyper.md` §3 (one sentence).

**Slice 2: answers are the owner's words (finding 4).**
- At `append` only (never at `validate`: transcripts are deleted after 30 days), an `answer` line, the hyper mode line included, is checked against the session's transcript, found as `<session>.jsonl` under the Claude projects directory (injectable for tests) through the cockpit's `findTranscript` (R-SSOT-01: no second reader).
- Owner words are the human turns plus the results of `AskUserQuestion` (ticket-tester asks through it), as `tools/cockpit/sources/transcripts.mjs` already reads them. Only turns after the sheet's waiting gate line count. A `verbatim` of 12 characters or fewer ("1A", "sim") must equal a whole turn or a whole answer of `AskUserQuestion`, trimmed; a longer one must occur in one, whitespace and case folded.
- Not found: refused, naming the nearest owner turn. Transcript not found: accepted with `unverified: true`, which run-audit counts.
- The mode line's `verbatim` must match the trigger list, one list: `HYPER_WORDS` in `checks.mjs` gains "modo hyper" and "run it autonomously", and a text test keeps it equal to `_shared/hyper.md`'s "Read when". This is the run that took "silent mode" (meaning headless e2e) for hyper.
- Grader: `ledger.test.mjs` with a fake projects directory: a fabricated "1A/2A/3A" refused, a real answer and an `AskUserQuestion` answer accepted, a mode line without a trigger refused, a missing transcript gives `unverified: true`.
- Files: `tools/run-state/ledger.mjs`, `tools/run-state/checks.mjs`, their tests, `tools/cockpit/sources/transcripts.mjs` only to export what is reused.

### Delivery 2: confirmed means shown, and budgets from the start (slices 3 and 4, about 110 min)

**Slice 3: what "confirmed" needs (finding 2).**
- One rule in `checks.mjs labels --run`: a line labelled `confirmed` that states a cause, a root cause or a reproduction (by its words) must cite at least one evidence ID of kind `reproduction`, `check` or `measurement`; a gate or step ID counts through the evidence ID its line cites; an evidence line with no kind does not count. Same shape as the existing absence rule (plan 051), which stays as it is.
- "Deviations: none" is already refused when it cites only a read (absence rule). The r4 gap was a deviation never recorded (approved files widened with no X-SCOPE stop): `labels` also refuses "Deviations: none" when the ledger holds an ID matching `DEVIATION_ID`. Prose forms stay out, as now.
- Grader: `checks.test.mjs`: a root cause confirmed on a read refused; the same line citing a reproduction passes; "Deviations: none" beside a deviation ID refused.
- Files: `tools/run-state/checks.mjs`, its test.

**Slice 4: loop budgets and cap numbers (finding 6).**
- Run contract §6: every playbook writes `stop_at_min` at its scope line (1.5 × the scope estimate), replaced at the go-ahead as now. The diagnosis rounds of bug-resolution and the map of feature-development then have a stop before the go-ahead.
- `product/references/phases/p3-build.md`: its review cap matches [R-REV-01] (decision D2).
- `_shared/review-brief.md`: `review: N/<cap>`, the cap of the playbook running it (feature-development 3, others 5).
- `_shared/exceptions.md` §3: review rounds count per delivery across re-entries from an outer loop; subagent hand-overs count per phase, not per continuation.
- `loop-caps.test.mjs`: a cap that cites [R-REV-01] without saying it is tighter states the rule's number (product's design review keeps its 2 rounds, "tighter than [R-REV-01]"); every playbook with a scope line writes `stop_at_min` there.
- Files: `playbooks/_shared/run-contract.md`, `playbooks/_shared/review-brief.md`, `playbooks/_shared/exceptions.md`, `playbooks/product/references/phases/p3-build.md`, `tools/playbooks/loop-caps.test.mjs`.

### Delivery 3: the learning loop measures (slices 5 and 6, about 70 min)

**Slice 5: red before, green after, counted at the next audit (finding 7).**
- `run-audit/references/phases/finish.md`: a case draft answered A names the check or eval that will hold it and is run once red on its source runs' shape; the delivery that answers it records the green run in its Done when.
- Every plan's Done when names the taxonomy categories it targets and the count it expects at the next audit; run-audit reads that line and reports met or not (the step that would have shown plan 051 missed).
- `tools/run-log/log.mjs` `auditNudge` reads `state.yaml` with `tools/lib/yaml-subset.mjs` `parse` (inside a try), which already drops trailing comments, instead of its own regex (4 closed runs missed), with its test.
- The lessons inbox: decision D3.
- Files: `playbooks/run-audit/references/phases/finish.md`, `playbooks/run-audit/references/phases/p3-sheet.md`, `rules/delivery.md` R-DEL-05 (one clause), `tools/run-log/log.mjs` and its test.

**Slice 6: wire the R-GIT-01 guard (finding 8), only on D4 A.**
- Add `tools/hooks/guard.mjs` to the PreToolUse hooks of `~/.claude/settings.json` for Bash and PowerShell, beside `account-guard.mjs`; run `guard.test.mjs` and `hooks.test.mjs`; prove one blocked `git reset --hard` in a main checkout and one allowed in a linked worktree.

## Order and coordination

Deliveries 1 and 2 touch `ledger.mjs` and `checks.mjs` in different functions; they run one after the other on main through worktrees. Delivery 3 is independent. No other session is running (ListAgents, 2026-11-18). Each delivery: one review (R-REV-01), its tests and the tests importing touched files, the full suite once against the baseline (3 known failures on main: start-work route table, product-ticket eos-kind in the installer test, pr-review huge-message timing).

## Out of scope

- Reproduction fidelity, records skipped (C8), fixes larger than their cause (C17): watched at r5 (findings 3, 9, 10 answered B). Plan 056 and [R-DEL-03] already address them.
- The calibration of the judges and the owner's first read: run-audit steps, not changed.
- The 3 known baseline failures.
- Any project's Vault content: the inbox decision D3 is applied by a session opened in that project.

## Decisions (for the owner)

- **D1. A run that keeps no ledger.** A (Recommended): detect, do not block. `log.mjs note` and the cockpit's alerts flag a run folder with no ledger, or a pushed bug-resolution subject with neither G1 nor G-REPRO; run-audit already counts it as R-ART-01. B: a PreToolUse guard refuses `git push` and `gh pr create` in a run worktree whose run has no ledger (stronger, more rigid, a new safety net).
- **D2. Product's review cap.** A (Recommended): 5, as [R-REV-01]. B: keep 3 and add product to R-REV-01's exception beside feature-development.
- **D3. The lessons inbox (145 lessons, 0 triaged).** A (Recommended): archive it as read-only input to run-audit, as plan 056 meant; the 127-row triage sheet is dropped. B: one triage session of about 30 min from that sheet, then archive.
- **D4. Wire `guard.mjs`** (R-SAFE-01: a safety net). It blocks three things: stash, reset, checkout, switch, restore, clean -f and amend in a main checkout (R-GIT-01); killing processes by image name (R-OPS-01); and every force push, `--force-with-lease` included, so a rebase of a run's own branch then needs a new branch or your push. A (Recommended): wire it as it is. B: wire it with force-with-lease allowed on a branch the run created. C: leave it unwired.
- **Delivery mode.** A (Recommended): the three deliveries in order, a stop and report after each. B: one delivery after another under `--hyper`.

## Done when

1. Each slice's checks were red on the r4 shapes before the change and are green after; the tests of touched files and the full suite match the baseline.
2. In their tests: `checks.mjs outward` exits 1 and `validate` fails on a ticket comment under hyper with no owner answer; `ledger.mjs append` refuses an answer whose `verbatim` is in no owner turn after its sheet, and a hyper mode line without a trigger phrase.
3. `checks.mjs labels` refuses a cause confirmed on a read and "Deviations: none" beside a deviation ID; `loop-caps.test.mjs` failed on the product build cap before its fix and passes on the design review's tighter cap.
4. At run-audit r5, over at least 10 runs started after this plan lands: no outward action without its answer (C18 0); runs with a contract fail at most 21%; C4 at most 3 and C1 at most 2 in 10 judged runs; every run with no reproduction stopped at G-REPRO. This item is measured at r5, not a gate for landing.

## Estimate

About 285 minutes over three deliveries (105, 110, 70), plus one design review of this plan. Size L.

## Design review (independent, 2026-11-18; 13 findings, all taken)

One read-only reviewer over this plan and the code it changes. Taken into the slices above:
- **High:**
  - refusing a `side_effect` at append cannot stop an action already done (now a pre-check plus a `validate` fail);
  - `side_effect` had no field to name its answer (now `answer`);
  - ticket-tester's answers come through `AskUserQuestion` (now counted as owner words);
  - transcripts are deleted after 30 days (now checked at append only, through `findTranscript`).
- **Medium:**
  - the outward list was partial (now the contract's whole list);
  - the G2 refusal already covers the bug-resolution push (bullet dropped);
  - short answers match any turn (now only turns after the sheet; a short answer must be a whole turn);
  - `HYPER_WORDS` already existed and lacked two phrases (one list, held by a text test);
  - the two kind rules of slice 3 disagreed (one rule);
  - the "skipped item" clause could not be derived (dropped);
  - an exact cap match would refuse product's deliberate tighter cap (exempted);
  - D4 hid the force-push block (listed, with option B).
- **Low:** `stateField` duplicated the YAML reader (now `parse`).

## Log

- 2026-11-18, delivery 1 (slices 1 and 2), branch `plan-060`:
  - **New:** `tools/lib/owner-words.mjs` (a leaf module; `isOwnerTurn` moved there from the cockpit's `transcripts.mjs` by script), `checks.mjs outward`, `validate`'s outward rule from `OUTWARD_SINCE`, and the answer check at append.
  - **Red first:** `owner-word.test.mjs` failed on the missing module, then 14 tests passed.
  - **Review 1/5:** 7 findings, all fixed.
    - Critical: real typed turns carry `turnOrigin: "sdk"` or none, so every real answer would have been refused. The fixtures had used the terminal's `origin: human`. Fixed with a broader typed-turn predicate, tested on the real shapes and on this session's own transcript.
    - Medium: a line naming another session with no transcript is refused; hyper covers the push only in its own session; a description that marks a PR ready is hyper's.
    - Low: a gate in the same batch does not bar its answer; force-push, create-pr and open-pr are classed; the CLI names an action that is not outward.
  - **Tests:** 18 in the new file. The touched and importing tests match the baseline, failing only on the 2 known failures. The full suite fails only on the 3 known baseline failures.
  - **Review 2/5:** the Critical is closed. 1 Medium and 3 Low, all fixed; no Critical or High, so the review stops:
    - a force push is never hyper's;
    - `ready-for-review` targets count as the PR's ready flag;
    - local-command and shell output, and the host's restart notice, are not the owner's words;
    - a named session with no transcript is refused even without an env session.
  - **Simulated:** with the cutoff moved into the past, one existing CLI test needed an owner answer before its PR, and it now has one.

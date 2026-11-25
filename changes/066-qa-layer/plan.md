# Plan 066: one QA layer, used on its own and by every delivery playbook

Status: drafted 2026-11-24, size L ([R-DEL-05]: design review below, then one slice per session with its own sheet). The owner asked for an audit of one feature run ("auditar o Housekeeping em ListView … se faz sentido ou não, ou se é desperdício de token"), then for a QA layer that is generic and autonomous ("não fique usando coisas extremamente determinísticas … só define a missão dele com clareza e o objetivo final"), as a playbook in the existing format whose behaviour the other playbooks reuse, and answered the decision sheet with "implemente o plano e siga em frente", taken as yes to writing this plan with Q1 to Q3 of that sheet as recommended. Q1 is reopened below (see Questions) because the rename turned out wider than the sheet said. The owner then asked to choose the model that spends the fewest tokens for an equal or better result: T3.

## Why

The audited run (one client project; its records are in that project's Vault under the ticket's `runs/feature-development-r1` to `r3`):

| Fact | Label |
|---|---|
| The run proved every AC as written and cost $43.19 over 257 min; its review found 8 real findings | confirmed |
| A user-visible defect was found by the review, graded Low on a premise ("no source for the name") that the code refuted (the generated query existed), carried to the validation sheet as that premise, and shipped as a known limitation | confirmed |
| The e2e capture of that AC showed the defect; the spec asserted the error text and the request, so it passed; the owner caught it from the image, and the fix took about 20 min | confirmed |
| The filter was never seen filtering data in the UI: the only matching item had 0 records, so the FE rows were proved by the request variables and by the back end's API proof | confirmed |
| The owner then asked by hand for an exploratory, adversarial e2e layer beyond the ACs (r3); its brief had a 10-item charter | confirmed |

What this says about the playbooks, not about that ticket:
- Each delivery playbook proves the ACs as written, and none asks "does the feature work for the person who uses it". feature-development's e2e brief (`references/tests.md` §2) and bug-resolution's step 20 prove criteria; ticket-tester adds a fixed recipe of derived rows (`references/test-plan.md` §2).
- The three playbooks carry three versions of the test layer. Only the proof method is shared (`_shared/ac-verify.md`).
- The by-hand r3 shows the demand, and its charter shows the trap the owner named: a list of what to try, written from the last bug, makes the next run hunt the last bug.

## Decisions

- **D1. A shared layer, not a playbook inside a playbook.** The owner asked whether feature-development and bug-resolution should call ticket-tester itself. Weighed:

  | | Call ticket-tester whole | One shared layer (chosen) |
  |---|---|---|
  | Single source | yes | yes for the mission, the outcome and the limits: `_shared/qa.md`; each caller adds only its proof strictness (D5) |
  | Cost | a second intake, test plan, G-PLAN and G-ASK sheets, final sheet, Finish and DoD, a second run folder and ledger, and a second stack start; P2 reruns the checks the caller already ran (full suite included) | one dispatch at the caller's test step, on the caller's stack and records |
  | Fix loop | ticket-tester's P6 and the caller's build or fix subagent would both own fixes | the caller's existing fix path (feature-development `tests.md` §4, bug-resolution G4's on-fail) |
  | Owner turns | sheets twice | none added: findings land on the caller's sheet |
  | Precedent | none in Core | `_shared/review-brief.md` (review is shared, pr-review is not invoked), `_shared/ac-verify.md` |

  Running ticket-tester after a delivery stays available when the owner wants a separate, later QA pass ("testa a ABC-123"); it is a routing choice, never a dependency.

- **D2. The layer states a mission, an outcome and limits; never a method.** No charter, no checklist of things to try, no list drawn from past bugs. What a QA engineer would try is the model's call. Limits are of two kinds, both kept: safety (what may be touched) and loop guards (what stops a loop that is not converging). Neither says what to test.
- **D3. One layer replaces each playbook's own e2e brief** (sheet answer 3A): feature-development's `tests.md` §2 brief, ticket-tester's derived-row recipe, and bug-resolution step 20's e2e item. Unit, integration and full-suite steps stay where they are.
- **D4. Model by measurement** (T3): the default until the eval is the balanced tier, with a short deep judge.
- **D5. Proof strictness stays the caller's.** The layer's outcome asks for evidence that observes the effect; ticket-tester keeps its stricter base-batch proof (a spec red on a base stack), because a standalone verdict on someone else's work rests on it; feature-development writes no red run for e2e ([R-TEST-01]) and does not start a base stack for the layer. Each caller says this in one line, citing its own rule.

## What changes

### T1 `playbooks/_shared/qa.md`, the layer (target: under 70 lines)

**Mission.** You are the last check before a real person uses this change. Find out whether the feature as a whole works: correct, complete, faithful to the ticket's acceptance criteria and to the intent behind them, clean, and free of bugs, as the people who use it will meet it, with realistic data. Report every way it falls short. Passing the scripted criteria is where you start, not the bar.

**The outcome** (what the caller reads):
1. A verdict in one line: would you ship it, and why.
2. Each acceptance criterion with the evidence that proves it: evidence that observes the effect a user would see (the rows, the totals, the state), not only the request sent. A proof on data that could not show a failure (an empty result where the criterion is about which records appear) is `probable`, with the reason. The caller may ask for more (D5).
3. Findings, each with: severity on the one scale (`_shared/review-standards.md`, Weighing a finding), the steps to reproduce, expected against actual, its evidence file, and whether this change causes it, it was already there, or it is unclear. A finding whose expected result the ticket does not state is at most Medium and carries the question to settle, never an AC failure on its own (moved here from ticket-tester `test-plan.md` §2, now general).
4. What was not tested and why, so the gap is visible and not silent.

**Freedom.** How to test is yours: the running app, its API, the code to aim at, the data the environment holds. Prefer what the system does over what the code suggests. Spend the time where a defect is likely and costly.

**Limits** (each cites the rule or shared file that holds it, never restated):
- *Safety.* Never change product code; tracked files only in the spec folder the caller names ([R-SCOPE-03]). A write to a deployed or shared environment only within the write class the owner answered at the caller's sheet, each created thing named so it is found and deleted before returning; anything else is `X-SAFETY` (`_shared/exceptions.md`), returned as a gap. Headless and hidden ([R-OPS-03]); every process recorded with its `process` lines and stopped by PID ([R-OPS-01]); shared services and held ports as `_shared/ac-verify.md` §2 (One server per run, One login per run, credentials only in the login step).
- *Loop guards* (cost limits, each with the incident behind it, moved from `feature-development/references/tests.md` §2 with their wording and values, so every assertion `subagent-rules-across-skills.test.mjs` holds today, its lines 16 to 34, reads them here; a regex changes only where the words around a guard change, never its value or its meaning): a timeout of 90 s per test, exploring a screen included (on 2026-11-09 discovery specs at the default 3-minute timeout spent most of an e2e subagent's calls); at most 5 attempts or 15 minutes per spec or check, the stack's start not counted; the same failure twice after a named change is a gap at once ([R-TEST-03]); a credential missing, or rejected by the login step itself with a fresh session, returns at once, while a 401 or 403 after the login is not this: it may be the defect; a held port returns with the holder's PID; data a criterion needs that the environment does not hold is a gap (outcome item 4), never hunted for (a hunt took 10 minutes for one row), which is how "the data the environment holds" in Freedom reads; headless is how the browser runs, never a reason to skip; the ceiling and state file of [R-AGT-02], at most 2 hand-overs; the time box from the brief. These stop a loop that does not converge; none says what to test (D2).
- *Records.* Raw output to `<tmp>/eos/<run>/`, summaries to the run (EFF-33).

**The brief** (`playbooks/_shared/qa-brief.md`, a template the caller fills; context only, first line `tier:` per plan 065): the change and its commits, the criteria file, how the stack starts (or the running stack's URL and PIDs), the login, the write class answered for this environment, the design frames and spec when the caller has them (`_shared/design-parity.md` §3 and §4 stay the caller's requirement), the spec folder and whether specs are committed (the caller's convention), the time box, where to write, and the return contract (at most 15 lines, the state file `subagents/<name>-state-<k>.md` and a report that starts with `ceiling` past about 60 calls, the last line exactly `report: done`, as `subagent-rules-across-skills.test.mjs` lines 35 to 37 hold today). It carries no instructions on what to test.

**The judge** (T3): a read-only deep pass over the hunt's output. It reads the findings, their evidence files, the criteria and the code at the HEAD under test, and settles each finding's severity, whether it is real, whether the change causes it (T2.4), and any premise a finding or a deferral rests on ("needs a new query", "no source for"), checked against the code. Its return is the verdict and the settled findings; the main thread records it and does not re-judge.

### T2 Each playbook uses the layer

1. **ticket-tester becomes the QA playbook.** Its P2 to P4 proof subagent works from the layer: the checks (P2) and the AC rows (P3) stay, since "every check green, every AC proved" is part of the outcome, with its base-batch strictness (D5). The derived-row recipe goes, and so does every place that reads it: `references/test-plan.md` §2 and the §6 template's derived rows; `p2-p4-prove.md` step 18's "the derived boundaries", step 19 and G-AC's `AC-n.k` (G-AC reads the `AC-n` rows; the hunt's findings are `F<n>` as today); `_shared/ac-verify.md`'s `AC-n.k` ID line; the plan sheet and final-sheet assets; `ticket-tester-skill.test.mjs`. Its description gains the QA wording ("faz o QA da ABC-123", "QA this ticket"). Its sheets and P6 are otherwise unchanged.
2. **feature-development.** `references/tests.md` §2's e2e brief becomes one dispatch of the layer at the build HEAD, then the judge; the loop guards now live in the layer (T1), and the main thread's handling of a cut return, a credential gap and a held port stays in §2 as it is; §5's AC matrix is written from outcome item 2; a Critical or High the change causes goes through §4 (fix in this phase), and the rest onto the ship sheet as today; specs are committed as §2's last paragraph says today.
3. **bug-resolution.** Step 20 runs in the continued fix subagent, which cannot dispatch, so the layer moves out of it: the fix subagent returns step 20's other items (regression N of N, related tests, its `G4:` line without the e2e item) and keeps the dev server up; the main thread then dispatches the layer with that server's URL and PID, scoped by its brief to the reported flow and the flows the diff touches, then the judge, and stops the server by PID when they return (as `p6-verify.md` already has it stop the server). G4 reads the layer's outcome: a Critical or High the change causes fails G4 into its existing on-fail path; the rest goes on the ship sheet. Whether a small fix runs it is Q2.
4. **Attribution and the gates.** The hunt proposes whether a finding is caused by the change; the judge settles it, and `already there` stands only with evidence about the base: the same behaviour at the base commit (a rerun there, as `tests.md` §3 and bug-resolution's base tree do for a failing test), or with the change's flag off. Which flow a finding is on is never that evidence, since a change to shared code breaks flows the diff never names. Anything else, `unclear` included, counts as caused by the change. Before the judge reads them, the main thread reruns each Critical or High finding at the base in the caller's existing base tree (feature-development's base worktree, bug-resolution's reproduction tree), from the finding's steps, and hands the judge the result. Any Critical or High caused by the change fails G3.4 or G4 as a red e2e does today, wherever it shows; only a judge-confirmed `already there` is adjacent, on the sheet ([R-SCOPE-03]).
5. **After a fix.** The layer's subagent is continued by its ID (EFF-22) with the fix HEAD to recheck each fixed finding and the flows the fix touches.
6. **Severity in triage.** The callers' triage rule ("this session does not re-judge a finding") applies unchanged; the judge settles premises before the finding reaches the sheet. A user-visible limitation the caller wants to ship is an open choice on its sheet, never a status: one line in each caller's sheet asset.

### T3 Model: the fewest tokens for an equal or better result

What drives the cost: the hunt is a tool-heavy loop (a snapshot, a request, a capture per step), so its cost is calls times context, and Opus 5.5 costs twice Sonnet 5.5 on every rate (`tools/cockpit/prices.mjs`). Opus is cheaper only if it needs under half the calls, and worth it only if it finds a Medium or worse that Sonnet misses. Evidence so far: proof and e2e phases moved to the balanced tier without more review rounds or High findings (EFF-34's pilot); the audited miss was a judgment against the code (a severity and a false premise), not a missing look.

Hypothesis, the default until the eval: the hunt on the balanced tier (`eos-executor`), and the deep judge (`eos-reviewer`'s tools, fresh context, about 10 to 20 calls) where reasoning from ambiguity happens (EFF-34). The main thread does not judge (plan 065 T2.3).

The eval decides (slice 2): arms `prev` (the current feature-development e2e brief, balanced: the cost and AC baseline), `S` (layer, balanced, no judge), `S+J` (layer, balanced, deep judge), `O` (layer, deep, no judge). The chosen arm is the cheapest that meets the recall and precision targets below. Plan 065's guard maps the chosen tier to its agent type; no `model:` in any text.

## Targets and acceptance

- **Cases.** Two new `evals/fixtures/shelf-app` cases, each a finished feature with ACs that pass as written and three planted defects outside them, of different kinds. The defects are planted by an executor whose brief asks only for "three defects of different kinds that the ACs do not catch, each one a real user would hit", and which never sees this plan's audit, so the cases are not shaped by the last bug (D2). Each case starts from a base clean of the bug cases' planted defects (`_grader/planted.json`); the grader keeps the case's planted list and never puts it in a brief.
- **Trials and grading.** Two trials per arm per case; a third for two arms within one defect of each other. A blind grader matches findings to the planted list, reading the arms' outputs in a rotated order, as the existing phase evals do. Budget: about $40 (probable, from the audited e2e dispatches at $2 to $5 each).
- **Recall:** the chosen arm finds, on average over its trials, at least 4 of the 6 planted defects at Medium or worse.
- **Precision:** at most one false finding at Medium or worse per case per trial.
- **ACs:** every case's ACs proved at least as `prev` proves them, under outcome item 2.
- **Cost:** reported per arm and per part (hunt, judge) from `collect.mjs`. The chosen arm's cost per case is at most 2× `prev`'s (probable target: the price of the added hunt; revisited with the owner if no arm meets recall within it). Among arms that meet recall and precision, the cheapest wins.
- Results go to `evals/ticket-tester/RESULTS.md` (new) and `evals/feature-development/RESULTS.md`; an EFF row only after (EFF-29).
- **Field check** (not a slice's Done when; a project task, asked for in that project's session, [R-PROJ-01]): the chosen arm, once, on the audited FE commit before its fix, with a brief that names no finding; the result is recorded in that project's Vault. A miss is recorded, never tuned for (D2).

## Slices

| Slice | Size | What | Done when |
|---|---|---|---|
| 1 | M | T1: `_shared/qa.md` and `_shared/qa-brief.md`; failing tests first: `subagent-rules-across-skills.test.mjs` reads the loop guards from `qa.md` (assertions moved, none loosened, [R-TEST-03]), `model-tiers.test.mjs` covers `qa-brief.md`'s `tier:` line, and a test that the layer names no method list | those tests pass, `budget.test.mjs` included |
| 2 | M | T3's cases, grader and arms | the arms run; the chosen arm is recorded in RESULTS.md with recall, false findings and cost per part |
| 3 | M | T2.1 with the chosen tier; `ticket-tester-skill.test.mjs` updated first | the playbook tests pass; no `AC-n.k` or derived-row text remains in ticket-tester; `ac-verify.md` keeps `AC-n.k` only as the ID of runs before this plan, because the cockpit still reads their matrices (`tools/cockpit/sources/runs.mjs`) |
| 4 | M | T2.2 to T2.6; `feature-development-skill.test.mjs`, `bug-resolution-skill.test.mjs` and `subagent-rules-across-skills.test.mjs` updated first | those tests pass; no playbook keeps its own e2e brief; bug-resolution's G4 reads the layer's outcome |
| R | L, only on Q1 = A | rename `ticket-tester` to `qa` across about 60 tracked files, with an alias so run records under the old name resolve | its own plan and design review first |

Slices 1 to 4 each have their own sheet and the owner's yes ([R-SCOPE-01]); slice 2 must land before 3 and 4 so they name the measured tier.

## Questions

- **Q1. The name** (reopened). The sheet's 1A (rename to `qa`) assumed a few files; the name appears in about 60 tracked files (cockpit sources and tests, run-state, run-log, playbook tests, PRD pages) and in every Vault run record of that playbook. A) Rename as slice R, its own plan; B) keep the id `ticket-tester`, add the QA wording to its description so "faz o QA da ABC-123" routes to it (recommended: the same behaviour for one line; a rename is a restructuring of its own, [R-DEL-03]).
- **Q2. bug-resolution's small fix** (at most 5 product files, the rule that skips the full suite). A) the layer runs, scoped to the reported flow, time box 20 min (recommended: a narrow fix can still break the flow around it); B) skipped for a small fix, a default the ship sheet shows.
- **Q3. Time box per dispatch.** A) the caller's estimate sets it, default 45 min (recommended); B) a fixed 60 min.

## Coordination

- Plan 065 owns the tier guard and the `tier:` lines; this plan names agent types only, and slice 1 starts after 065's slice 1 has landed so `model-tiers.test.mjs` already holds.
- Plan 064's records rules (EFF-33) apply to the layer's outputs as they are.
- The audited ticket's r3 belongs to its own session; this plan does not touch it.

## Out of scope

- The audit's other proposals (severity examples in `review-standards.md`, non-vacuous test data at the plan) as rules: outcome item 2 covers the second for the layer; anything more is a separate delivery (owner, sheet answer 2A).
- ticket-tester's sheets, base batch and P6, beyond T2.1.
- pr-review and pr-feedback.

## Design review (2026-11-24, `eos-reviewer`, deep, read-only)

Round 1: 0 Critical, 3 High, 11 Medium; every one taken into this text.
- F1 High: bug-resolution step 20 runs in the fix subagent, which cannot dispatch: T2.3 moves the layer to the main thread with the dev server's URL and PID, and says how G4 reads it (confirmed: `p6-verify.md` line 5; `eos-executor` has no Agent tool).
- F2 High: the e2e loop limits, pinned by `subagent-rules-across-skills.test.mjs`, would be dropped: D2 and T1 keep them as loop guards in `qa.md`, and slice 1 moves the assertions first (confirmed: the test's lines 16 to 31).
- F3 High: a judge reading only findings cannot refute a premise like the audited one: the judge reads the code at HEAD (accepted as stated).
- F4 to F14 Medium: derived-row dependants listed (T2.1); proof strictness per caller (D5); outcome item 2 needs no base stack (T1); recheck after a fix (T2.4); writes under X-SAFETY, not a brief (T1 Limits); two trials and a blind grader (Targets); absolute recall and a stated cost cap (Targets); a clean case base and defects planted blind (Targets); the field check moved out of the slices ([R-PROJ-01]); four slices and slice R as L (Slices); frames and committed specs in the brief (T1).
- Recheck 1: F1 and F3 fixed (confirmed by the reviewer). F2 not fixed: the guard list left out the 90 s value, the 401/403 caveat, "per spec", discovery specs and the record hunt; now moved with their wording and values, each as a cost limit with its incident, and the record hunt read as an outcome-4 gap so it does not contradict Freedom. New N1 High: the hunt's own attribution could weaken G3.4 and G4; now the judge settles attribution, `already there` needs evidence, `unclear` counts as caused (T2.4).
- Recheck 2: F2 and N1 fixed (probable, the reviewer). New N2 High: "on a flow the diff does not touch" was accepted as evidence of `already there`, and the gate failed only on touched flows, so an indirect regression through shared code could pass; now only base or flag-off evidence counts, and any caused Critical or High fails the gate wherever it shows (T2.4). Low residue: the return-contract lines 35 to 37 of the test now have their home in `qa-brief.md` (T1).
- Recheck 3: N2 fixed; 0 Critical or High open. N3 Medium (nobody ran the base rerun `already there` needs): the main thread reruns each Critical or High at the base in the caller's base tree before the judge reads it (T2.4).
- `review: 1/5` round plus 3 rechecks of its Critical and High fixes ([R-REV-01], Markdown-only delivery).

## Log

- 2026-11-24: drafted from the audit; design review round 1 and 3 rechecks, every High fixed, 0 open. Not committed: waiting for the owner. Next: slice 1's sheet, after plan 065's slice 1 has landed.
- 2026-11-24: the owner answered "Implemente tudo e retorne as changes prontas": taken as yes to slices 1, 3 and 4 in one delivery, with Q1 B, Q2 A and Q3 A as recommended (assumed, not answered by letter). Plan 065's slice 1 had landed (abf56de). Built: `_shared/qa.md`, `qa-brief.md`, `qa-judge-brief.md`; feature-development Tests §2, Validate and ship asset; bug-resolution step 20 from the main thread, G4, fix brief, final.md row and ship asset; ticket-tester as the QA playbook (step 9 QA inputs, the hunt after step 19, the judge, verdict and severity by cause), its derived rows removed; run-contract §9 row; tests moved with the text and `qa-layer.test.mjs` new. The hunt runs on the balanced tier with the deep judge, the hypothesis of T3, until slice 2 measures it.
- Deviations: tests were updated after the text, not first; `feature-development/references/tests.md` §2 was first rewritten by a script, against [R-EDIT-01], then edited directly.
- Review of the combined diff: round 1, 2 High (a pre-existing High made ticket-tester FAIL and was offered as a fix; nobody ran the base rerun) and 11 Medium or Low; the Highs and F4 to F9, F11, F13 fixed; F12 answered by slice 3's Done when above; F10 by the judge's `needs base rerun`.
- Slice 2 (the eval and the tier choice) is not started: it needs its own yes, about $40 and several hours of trials.
- Playbook tests: 250 of 251 pass; the failure, `start-work-skill.test.mjs` (its route table lacks `product-ticket`), is outside this diff.

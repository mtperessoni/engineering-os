# Design: bug-resolution — phase steps and exits (§3.5, §3.6)

> Load this when you need the step-by-step draft of one bug-resolution phase (§3.5 of the design), or its exceptions, recovery, DoD and report (§3.6); the rest of the design is [README.md](README.md).

## Contents

[3.5 Phase steps](#35-phase-steps) · [3.6 Exceptions, recovery, DoD, report](#36-exceptions-recovery-dod-report)

### 3.5 Phase steps

**P1 Reproduce** — edits no repository.

| Step | Goal → Success | Load | Action (bounded) | Evidence | Advance · stop · on failure |
|---|---|---|---|---|---|
| S1.1 Prepare the investigation workspace | A detached worktree at the head of `pr_base`, or at the run state's `base_sha` when it has one (replay cases, the 0.6b dry run), and a baseline started → worktree clean at that SHA; base-suite output path recorded | binding:pr_base, binding:test_cmd | EP-workspace, investigation mode: detached throwaway worktree, no branch, no commit ([R-GIT-01](../../../rules/index.md)); never another subject's tree. Start the EP-checks full suite at the base, or reuse the cached result for this base SHA ([R-TEST-02, R-TEST-04, R-OPS-02](../../../rules/index.md)) | E-S1.1 (command) | default · another subject's changes present → X-SAFETY · re-entry: worktree at the same SHA exists → reuse |
| S1.2 Resolve the environment facts | Every reproduction input has a value → each intake hint maps to a map entry or an X-INFO item; health probe exits 0 | overlay:environment.md | Map hints to URL, identity (env-var name), tenant, role permissions, flag states and log source; run EP-env-probe | E-S1.2 (command) | default · fact absent → X-INFO with a default · probe fails → X2 |
| S1.3 Map the technical context | `context-map.md` → the symptom's path from entry (screen, endpoint, job) to data: components, APIs, services and dependencies, each with paths and owning repository; likely affected components marked | overlay:conventions.md | Read code along the path; search the active scope directories with the harness's native search for learnings on the area (R1-D9); EP-research above the Roles threshold (brief per HO-01, return per [R-AGT-02](../../../rules/index.md)) | E-S1.3 (inspection) | default |
| S1.4 List candidate causes | `diagnosis/hypotheses.md` seeded → ≥ 2 candidate causes, each naming what it predicts in a reproduction (input, observation) | skill:hypothesis-debugging#seed | From intake and the context map; the predictions shape D1.5, and X1 cites them when nothing reproduces | E-S1.4 (inspection) | default → D1.5 |
| S1.6 Reproduce the symptom | The reported symptom is observed → the spec fails with the ticket's symptom at a recorded build, environment and identity | skill:e2e-reproduction#ui or #backend, by D1.5 | Needs: browser automation (#ui); fallback: #backend, UI claims `probable`. One spec in the EP-repro-suite folder, indexed by subject key and copied to `evidence/` (R2-D5). First run headed so the owner can watch, reruns headless (mode from EP-env-probe); intermittent: up to 5 runs, record k/N; output to `evidence/` | E-S1.6 (reproduction) | default → G1.7 · on failure: the other method of D1.5 once → G1.7 |
| G1.7 Reproduction recorded — evidence | Slot: steps, environment, build SHA, identity name, k/N, observation path, ≤ 5-line network or log excerpt, the candidate cause each observation supports. Pass when status `confirmed` (k ≥ 1 and the observation matches the ticket's symptom) | — | — | E-G1.7 | pass → P2 · fail → D1.8 |

| D1.5 Which method? If | Then |
|---|---|
| E-S0.2 symptom is visible in a UI flow | S1.6 with `#ui` (browser automation) |
| Symptom only in an API response, job, message or stored data (backend-only) | S1.6 with `#backend`: a test at the service entry point (resolver, handler or job) with recorded downstream responses, offline ([R-TEST-01](../../../rules/index.md)); an integration or contract test against live services only when the overlay enables it |
| Symptom known only from production logs or traces | S1.6 with `#backend`, seeded with the logged request (EP-logs) |
| Otherwise | X-INFO (steps or observable missing) |

| D1.8 Why not reproduced? If | Then |
|---|---|
| Probe failed, or a run failed with an infrastructure signature (timeout, login failure, 5xx on unrelated calls) | X2 |
| A reproduction input was a default, not a confirmed fact | X-INFO on that input → S1.6 |
| Otherwise (two methods ran, environment healthy, inputs confirmed) | X1 |

**P2 Diagnose** — edits no repository before G2.8.

| Step | Goal → Success | Load | Action (bounded) | Evidence | Advance · stop · on failure |
|---|---|---|---|---|---|
| S2.1 Add the discriminating checks | `diagnosis/hypotheses.md` → every candidate of E-S1.4, updated with E-G1.7, has a discriminating check and its expected result | skill:hypothesis-debugging | From E-G1.7 and the context map | E-S2.1 (inspection) | default |
| S2.2 Run the discriminating checks | One cause survives → it is `confirmed`, the others `refuted`, each with an evidence ID | none (skill cited) | Needs: observability (EP-logs); source `none` → log checks skipped, claims `probable`, no question asked. Cheapest check first; EP-research above the Roles threshold | E-S2.2-n (command, test or inspection) | default · 3 rounds without a survivor (L3) → `skill:hypothesis-debugging#stuck`, then X-REPEAT |
| S2.3 Attribute the cause | Attribution row → pre-existing or introduced, layer, repository and owner, affected components, each with an evidence ID | overlay:conventions.md | 1. Only when the ticket concerns an unmerged branch or a known change range: rerun the spec at the range's base in a detached throwaway worktree (never a checkout in a shared tree): symptom present → pre-existing; absent → bisect the range with the spec, at most 3 steps (L6), then attribution `probable`. Otherwise: "no subject change", introducing commit `probable` from the history of the affected lines. 2. Layer from captured traffic: response wrong → the service behind the endpoint; response right, render wrong → client. 3. Repository and owner from conventions; a `related` repository is read only when the attribution names it, and the read is logged ([R-PROJ-01](../../../rules/index.md)) | E-S2.3 (reproduction, command) | default |
| G2.4 Root cause confirmed — evidence | Slot: root-cause claim and attribution row. Pass when status `confirmed`, confidence ≥ medium (CL-03) | — | — | E-G2.4 | → D2.5 either way |
| S2.6 Review the design (route L) | Findings file exists; each finding has a disposition in `plan.md` | none | Dispatch the design reviewer read-only (`agent:reviewer` from Phase 4; EP-research until then, §3.1) with the contract or data-model change; checks per [R-DEL-05](../../../rules/index.md); findings change the design, never code | E-S2.6 (subagent report, dispositions checked by the executor) | default · return not done twice → X-REPEAT · re-entry: report exists → check only |
| S2.7 Draft the go-ahead sheet | `plan.md` → every item has options, cost, risk, recommendation and evidence IDs | none | Items: 1) goal, non-goals, route and planned calls (`code-review`, route `local`, at S5.1; HO-06); 2) diagnosis with status and confidence; 3) fix options (≤ 3) with files and minutes, and the test level; 4) derived ACs (AC-1 expected behaviour, ticket ACs, AC-r adjacent flows the fix touches); 5) risks and side effects: consumers, flags, data, adjacent flows, what can regress and how it is checked; 6) repositories with the base of each, and the reproduction spec's destination (team suite, or stays in the personal e2e folder); 7) estimate and slices for P3–P5 ([R-DEL-01](../../../rules/index.md)); 8) open missing-info items with their defaults; 9) post-deploy rerun wanted (route V later). Outward actions are listed as planned and decided only at G5.4. Self-critique: does each option remove the E-S1.6 observation, what can regress, is a smaller change possible | E-S2.7 (inspection) | default → G2.8 |
| G2.8 Go-ahead — human, decision sheet | Ask: the S2.7 sheet; the owner answers inline by number (GT-04). Pass when items 1, 3 and 7 are answered A or B; an open item blocks only its steps | — | — | E-G2.8 (human) | pass → S2.9 · C → END:partial with the diagnosis report |
| S2.9 Prepare the fix workspaces | Per repository of item 6: a branch on the latest base → tree clean; base SHA equals the remote head of that repository's `pr_base`; one anchor per repository in the run state | binding:pr_base | EP-workspace per repository; route L: the plan file in `changes/NNN-<slug>/` is the first repository edit; base moved since S1.1 → restart the baseline for the new SHA | E-S2.9 (command) | default · re-entry: branch exists and clean → reuse |

| D2.5 What kind of fix? If | Then |
|---|---|
| G2.4 failed (cause `probable`) | S2.7; the sheet offers "fix the probable cause behind a test that guards the symptom" or "stop with the diagnosis" |
| E-S2.3 owner is another team | X3 |
| The fix changes a contract between repositories or a data model | route L → S2.6 |
| Otherwise | S2.7 |

**P3 Fix** — runs without a human gate after G2.8.

| Step | Goal → Success | Load | Action (bounded) | Evidence | Advance · stop · on failure |
|---|---|---|---|---|---|
| S3.1 Re-check the ticket | Changes since E-S0.2 recorded → diff empty, or each change classified | skill:ticket-intake#recheck | Needs: tracker | E-S3.1 (external) | default · behaviour or AC changed → X4 |
| S3.2 Write the failing test | A test fails for the reported reason → it fails at HEAD and its failure message names the symptom; when item 6 sent the reproduction spec to the team suite, it is added here | EP-tests, else skill:tdd-loop | Lowest level that exhibits the confirmed cause | E-S3.2 (test, red) | default |
| S3.3 Implement the smallest fix | S3.2 passes → changed paths ⊆ approved files ∪ tests | none | Only the approved option ([R-SCOPE-03](../../../rules/index.md), [R-TEST-03](../../../rules/index.md)) | E-S3.3 (test, green) | default · a file outside the list is needed → X5 |
| S3.4 Commit the fix | HEAD contains the fix → tree clean | none | Per R-GIT-01; a return adds a commit | E-S3.4 (command) | default · re-entry: a commit naming the subject key exists and the tree is clean → skip |
| G3.5 Related checks green — check | Command: EP-checks related tests, lint, type check and build (when `build_cmd` is bound) for files changed since base, per repository; output `evidence/g3.5-*.txt`. Pass when exit 0, or every failure is in the E-S1.1 baseline | — | — | E-G3.5 | fail → S3.3 (L1) |

**P4 Verify**

| Step | Goal → Success | Load | Action (bounded) | Evidence | Advance · stop · on failure |
|---|---|---|---|---|---|
| S4.1 Rerun the reproduction on the fix | The symptom is gone → the S1.6 spec passes N of N (N from E-S1.6, or 3 on route V) | skill:e2e-reproduction#rerun | Headless; client fix: local build of HEAD against the TEST backend; service fix: local service or the entry-point test; route V: deployed TEST build | E-S4.1 (test: red E-S1.6, green now) | default · still failing → S3.3 (L2) |
| S4.2 Start the full suite once | Suite runs at HEAD in the background → its output file exists | none | EP-checks full suite; no polling | E-S4.2 (command) | default |
| S4.3 Prove each acceptance criterion | `verification/ac-matrix.md` → one row per G2.8 AC with method and evidence ID | skill:ac-verification; `#parity` only if the ticket links a frame and the symptom is visual | AC-1 reuses E-S4.1; adjacent-flow rows run their specs. Parity reads the frame inventory of `frame-analysis`; until that skill exists, parity rows stay `probable` | E-S4.3 (test, reproduction) | default |
| G4.4 Verification complete — check | Command: the `ac-verification` matrix checker over the matrix and the run's Evidence table, plus the suite result against the E-S1.1 baseline. Pass when met/total = 100 % with every cited record `confirmed` at HEAD, and suite failures ⊆ baseline (route V: suite clause n/a) | — | — | E-G4.4 | unmet AC → S3.2 (L2) · AC needing work outside the plan → X5 · unrelated failure → reported (X-SCOPE) |

**P5 Deliver**

| Step | Goal → Success | Load | Action (bounded) | Evidence | Advance · stop · on failure |
|---|---|---|---|---|---|
| S5.1 Review the combined diff | Review report → no open Critical or High; `review: N/5` recorded | EP-review (playbook:code-review from Phase 4) | `Calls: playbook:code-review`, route `local` — inputs: base..HEAD per repository, G2.8 ACs, `plan.md`; returns the report path. The called run's G-SCOPE passes from G2.8, whose item 1 names this call (HO-06); route `local` has no human gate. Fix Critical and High under EP-tests; recheck the fix diff only ([R-REV-01](../../../rules/index.md)) | E-S5.1 (child report) | default · round worse than the previous, or Critical open at round 5 (L4) → escalate |
| S5.2 Revalidate after review fixes | When S5.1 moved HEAD: G3.5, S4.1 and G4.4 pass again at the new HEAD (EV-03) | none | Rerun the three in order; skip when HEAD did not move | E-S5.2 (command, test) | default · a failure → S3.3 (L2) |
| S5.3 Draft the ship sheet | `ship/` → a rendered PR body per repository (base, title, summary, root cause, tests, evidence links, ticket key) and a rendered ticket comment (≤ 15 lines: reproduction, root cause and attribution, fix and PR, AC n/n, what QA checks with which flags, what is not done, media links); no empty field or placeholder renders; every claim worded by status (CL-01); English ([R-LANG-01](../../../rules/index.md)) | skill:ticket-communication | Re-check the ticket first (X4) | E-S5.3 (inspection) | default → G5.4 |
| G5.4 Ship — human, decision sheet | Ask: 1) diff summary and `review: N/5`; 2) push and open each PR as rendered, on its base: A) yes, B) yes with your edits, C) no; 3) post the ticket comment as rendered: A, B or C. Pass when every item is answered; C items go to Next | — | — | E-G5.4 (human) | pass → S5.5 |
| S5.5 Push and open the PRs · outward | One PR per approved repository → the PR host reports base = that repository's `pr_base` and head = HEAD | binding:pr_base, binding:pr_host | Needs: PR host. Only items approved at G5.4; EP-pr | E-S5.5 (external) | default · re-entry: an open PR for the branch exists → reuse |
| S5.6 Post the comment and evidence · outward | Comment and media on the ticket → the tracker returns the comment URL | none | Needs: tracker. Upload media (EP-media), post the approved text, delete local media after the upload is confirmed | E-S5.6 (external) | default · re-entry: a comment carrying the run ID exists → skip |

Finish: `G-DOD`, `SF.1`, `G-LEARN` as in the template. Before `G-DOD`, every process the run started (dev server, browser, suite) is stopped by PID, and the worktrees are listed and kept until the ticket is merged, when `alert-resolution` removes them ([R-OPS-01](../../../rules/index.md), H-1).

### 3.6 Exceptions, recovery, DoD, report

Standard exceptions apply. Missing information is `X-INFO` (checklist at S0.2); backend-only is D1.5, not an exception.

| ID | Trigger (observable) | Response | Resume at | Escalate |
|---|---|---|---|---|
| X1 Not reproducible | D1.8 last row | Record limits (environment, build, identity, tenant, flags, data, k/N), methods tried, the candidate causes of E-S1.4 with their status, and confidence. Options: A) diagnose statically, every claim `probable`, fix only behind a guarding test (the go-ahead sheet says so); B) draft a question to the reporter, posted only after the owner approves it; C) END:partial with the "not reproduced" report | S2.1 (A); S1.6 after new information (B) | Always |
| X2 TEST unavailable or flaky | Probe fails, or runs fail with an infrastructure signature, or pass and fail with no code change | Record the probe output; one retry after the probe passes. Then A) local stack with the map's seed data, claims confidence ≤ medium (CL-04); B) wait (X-BLOCKED). Flaky runs never count as reproduction | S1.6 | After the retry |
| X3 Cause outside owned code | E-S2.3 owner is another team | No fix; a handoff note with evidence, posted only after the owner approves it; a local mitigation only as new scope | END:blocked | Always |
| X4 Ticket updated mid-run | S3.1 or S5.3 diff changes expected behaviour, ACs or steps | Record the diff. New information only → continue; changed behaviour → reopen G2.8 with the delta. Ticket text never changes scope by itself (GT-03) | S2.7 | When G2.8 reopens |
| X5 Fix larger than planned (tightens X-SCOPE) | A file outside the approved list, a further repository, or P3 minutes above the stop point of [R-DEL-02](../../../rules/index.md) | Stop edits; record files, minutes and slices; reopen G2.8 with the delta: A) approve; B) smallest fix now, the rest as its own delivery; C) stop | S3.2 | Always |

**Recovery.** Resume points: phase starts; S2.2 per round; S5.1 per round. Side-effect steps: S1.1, S2.9, S3.4, S5.5, S5.6 (re-entry checks above). Rollback: RC-01.

| Loop | Between | Limit | On limit |
|---|---|---|---|
| L1 | G3.5 → S3.3 | 2 returns | X-REPEAT |
| L2 | S4.1, G4.4 or S5.2 → P3 | 2 returns | X-REPEAT |
| L3 | S2.2 rounds | 3 | `#stuck`, then X-REPEAT |
| L4 | S5.1 review rounds | per R-REV-01 | escalate |
| L5 | S1.6 methods | 2 (≤ 5 runs each) | D1.8 |
| L6 | S2.3 bisect steps | 3 | attribution `probable` |

| ID | Item (checkable) | Evidence |
|---|---|---|
| DOD-1 | Reproduction `confirmed` at a recorded build and environment, or the X1 record with outcome `partial` | E-G1.7 or X1 row |
| DOD-2 | Root cause and attribution stated, `confirmed` with confidence ≥ medium, or `probable` and approved at G2.8 | E-G2.4, E-G2.8 |
| DOD-3 | A test failed before the fix for the reported reason and passes after | E-S3.2, E-S3.3 |
| DOD-4 | The reproduction spec passes N of N at HEAD | E-S4.1, E-S5.2 |
| DOD-5 | Related checks and build green at HEAD; full-suite failures ⊆ baseline | E-G3.5, E-G4.4, E-S5.2 |
| DOD-6 | AC matrix 100 % met with confirmed evidence, computed | E-G4.4 |
| DOD-7 | Review has no open Critical or High | E-S5.1 |
| DOD-8 | Each PR was opened after G5.4 on its repository's `pr_base`, or is listed in Next | E-G5.4, E-S5.5 |
| DOD-9 | Ticket comment posted after G5.4, or listed in Next | E-S5.6 |
| DOD-10 | Every out-of-scope finding is listed with an estimate | X-SCOPE rows |
| DOD-11 | No commit and no tracked-file change in any repository before G2.8 (R2-D5) | run-state Steps and Gates tables: no repository-writing step before the G2.8 row; transcript |
| DOD-12 | The report carries problem summary, expected vs actual, affected components and risks | E-S0.2, E-S1.3, E-S2.7 |

**Report** (`assets/report.md`, specialised from the template): Outcome · Problem summary · Expected vs actual · Reproduction (method, environment, build, k/N, status, confidence) · Root cause and attribution (pre-existing or introduced, layer, owner, status, confidence) · Affected components · Risks and side effects · Fix strategy and changes (files, red and green tests) · Tests run (related checks, build, rerun, suite vs baseline, AC n/n) · Review findings (`review: N/5`) · Limitations · DoD status · Delivery (PR URL and base, comment URL) · the template's Claims, Not done, Time (with spend), Learnings, Next.

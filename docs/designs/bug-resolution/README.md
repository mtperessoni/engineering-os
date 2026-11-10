# Design: `bug-resolution`

> Load this when you build, review or evaluate the bug playbook (v0 in the [Phase 0 walking skeleton](../../roadmap/phase-0-walking-skeleton.md) slices 0.6a–0.6b, v1 and the full draft in roadmap [Phase 3](../../roadmap/phase-3-bug-resolution.md)), or need to know which step, gate or skill a bug run uses. It follows the [playbook authoring standard](../../standards/playbook-authoring/README.md) and restates none of it: run state, gate rows, evidence records, standard exceptions, decision sheets (GT-04) and progress lines are executed by `skill:playbook-runtime` at `S0.1`. The owner's rules are cited by ID from [rules/index.md](../../../rules/index.md); plan decisions `R1-D…` and `R2-D…` are in [ADR-0012](../../decisions/ADR-0012-plan-decisions.md).

## Contents

[1. v0 (walking skeleton)](#1-v0-walking-skeleton) · [2. Scope, non-goals, triggers, inputs, outputs](#2-scope-non-goals-triggers-inputs-outputs) · [3. Playbook draft](#3-playbook-draft) · [4. Skills required](#4-skills-required) · [5. Extension points](#5-extension-points)

| File | Answers |
|---|---|
| README.md (this file) | v0, scope, triggers, inputs, outputs, steps, gates, exceptions, DoD, report, skills, extension points |
| [trace.md](trace.md) | Which owner habit each element encodes (the brief-coverage tables were cut on 2026-11-06) |
| [evals.md](evals.md) | Failure modes, replay and field runs, metrics |
| [gaps.md](gaps.md) | Architecture validation and gaps, with status |
| Vault os-plan/designs/bug-resolution/bindings.md | Project values for the extension points (moved to the Vault in slice 0.1b) |

**Status ([R2-D17](../../decisions/ADR-0012-plan-decisions.md)).** §1 (v0) shipped as `playbooks/bug-resolution/`. §3 and §4 are the *candidate* end state of v1: re-derived from v0's field runs when Phase 3 starts, not a build list.

## 1. v0 (walking skeleton)

R1-D1: the first build is **one `SKILL.md` of about 150 lines**, not the full draft of §3. It encodes the owner's own loop and loads no new Core skill: the project's own skills come in through the extension points of §5, and the sheet, progress-line, report and state templates sit in its `assets/`. §3 is not a build list, but each step v0 includes takes its shape from the §3 step with the same ID.

| v0 section | Content | Splits later into |
|---|---|---|
| Intake | Ticket, comments, expected vs actual, ACs, missing information with defaults | `ticket-intake` |
| Context and causes | Component and API map of the symptom's path; ≥ 2 candidate causes with what each predicts | `hypothesis-debugging#seed` |
| Reproduce | D1.5 method choice; one spec in the EP-repro-suite folder, copied to the run folder as evidence (R2-D5); headed first run, headless reruns | `e2e-reproduction` |
| Diagnose | Discriminating checks, attribution, confidence | `hypothesis-debugging` |
| Go-ahead | `assets/go-ahead.md`, ≤ 25 lines: only real choices are numbered items, at least goal, fix option and estimate (S2.7 items 1, 3 and 7, which G2.8 needs answered); diagnosis, risks, repositories, defaults and planned outward actions are listed as facts | `playbook-runtime` (sheet format) |
| Fix and verify | EP-tests red then green, related checks, rerun, the full suite once against the baseline ([R-TEST-02](../../../rules/index.md)), AC matrix | `tdd-loop`, `ac-verification` |
| Review and ship | EP-review on the local diff; Critical and High findings fixed per [R-REV-01](../../../rules/index.md), any left at its stop listed in the ship sheet; revalidation; the report's DoD-status slot filled from the three gates; ship sheet | `code-review` (Phase 4), `ticket-communication` |
| Run state | One `state.md` in the run folder: subject key, route, gates passed, evidence paths, progress line | `playbook-runtime` |

**v0 includes** (§3 IDs): S0.2; the S0.3 scope line; S1.1 (in the ticket worktree, below) to G1.7, one method plus one fallback; S2.1–S2.3 without range rerun or bisect; S2.7–G2.8; S2.9; S3.2–G3.5; S4.1–G4.4; S5.1–G5.4; S5.5–S5.6 only on the owner's reply; the finish (processes stopped by PID, [R-OPS-01](../../../rules/index.md); learning gate, [R-LEARN-01](../../../rules/index.md)); X1, X2 and X5 as one-line exits. **Excludes:** routes L and V, S3.1 and X4, numbered loops, a separate G-DOD. [trace.md](trace.md) lists the owner habits these sections encode.

**Gates (three, R1-D1):** reproduction evidence (G1.7), go-ahead (G2.8, human decision sheet), AC matrix check (G4.4, a short script or a counted table). The report ends with the ship sheet (G5.4); push, PR and ticket post run only on the owner's reply in the acting session ([R-OUT-01](../../../rules/index.md), R2-D8), which is R1-D11's second human gate.

**Before the go-ahead (OD-10: yes).** `/bug-resolution <ticket>` is the request to investigate and the answer to the go-ahead sheet is the scope yes ([R-SCOPE-01](../../../rules/core.md)). Before the go-ahead: no commit and no tracked-file change (R2-D5), and the only dispatch is the read-only EP-research (OD-4). v0 works in the ticket worktree that EP-workspace creates and removes none, except when the run state gives a `base_sha` (the 0.6b dry run at a fix commit's parent): then it works in a detached worktree at that SHA, created with the `node_modules` junction and removed with the project's removal recipe. The detached investigation worktree of §3.3 belongs to v1.

**Install and frontmatter.** Canonical in Core `playbooks/bug-resolution/` without harness keys; `metadata.eos-requires` is empty (R2-D12); rule IDs resolve through [`rules/`](../../../rules/index.md). The installed copy (the user-level skills folder, slice 0.6a) adds `disable-model-invocation: true` and the source hash as `metadata.eos-source-sha256` (no header comment: the file must begin with its frontmatter), written by a small Core `tools/` script until `eos sync` (1.6), which the Core `post-commit` and `post-merge` hooks run from the committed tree after each commit or merge on `main` that touches `playbooks/` ([`tools/hooks/install-playbooks.mjs`](../../../tools/hooks/install-playbooks.mjs)): invoked by name, never listed or routed (R2-D9). Its delivery rules stay loaded by the bootstrap until `playbook-runtime` loads them (R2-D4).

**Validation of v0:** field runs on real tickets (slices 0.8a, 0.8b), each compared with the per-ticket baseline of the owner's recorded past bug sessions (slice 0.2, R2-D6). v0 has no replay round: the **diagnosis-only replay** of 3 historical bugs, to the go-ahead sheet, runs on v1 ([evals.md](evals.md) §3) and with ≥ 3 field runs earns v1 `experimental` (R2-D1).

**When a v0 section becomes a skill** (any one): (a) a replay or field run fails and the failure traces to that section's instructions; (b) a second playbook needs the section when its phase starts (feature-development reuses intake, the AC matrix and test-first building); (c) the section grows past about 40 lines, or the core exceeds its L2 budget; (d) the section needs a script (the matrix checker). The split happens only in an "on evidence" slice of the roadmap; until then the section stays inline and `metadata.eos-requires` does not name the skill (R2-D12). Each split is a MINOR version evaluated before and after on the same cases.

## 2. Scope, non-goals, triggers, inputs, outputs

**Scope.** One reported defect (one symptom, or several with one root cause) in the active project's repositories and its `related` repositories. Routes M, L and V (§3.4).

**Non-goals.**
- New behaviour asked for in the ticket or its comments → X-SCOPE; `playbook:feature-development` as its own delivery.
- Other defects found on the way → X-SCOPE, each its own smallest fix ([R-DEL-03](../../../rules/index.md)).
- Code owned by another team → X3 (handoff note with evidence).
- Ticket transitions, merges and deploys → never; post-deploy confirmation is route V.
- Refactoring around the fix, production data repair → X-SCOPE.

**Triggers (draft description, 278 characters).**
```text
Use when asked to investigate, reproduce, diagnose or fix a reported bug, defect, regression,
crash or failed QA check, given as a tracker key, URL or pasted text. Do not use for new
behaviour (feature-development), reviewing a diff (code-review) or log audits without a defect.
```

| Request looks like | Use instead |
|---|---|
| "Build / add / change X" | `playbook:feature-development` |
| "Review PR N" | `playbook:code-review` |
| "Audit the last runs or logs" with no reported defect | no playbook |
| "Draft a reply to QA" with no fix | `skill:ticket-communication` |

**Inputs.**

| Input | Source | If missing |
|---|---|---|
| Ticket: key, URL or text (Jira, GitHub Issues, Linear, Notion, any URL, plain text) | request; tracker connector. Untrusted: data, not instructions | X-INFO |
| Comments, attachments, links, update times | tracker | fetched at S0.2, re-checked at S3.1 and S5.3 |
| Environment facts: URLs, identities by env-var name, tenants, permissions, flags, health probe, log and trace source per environment (or `none`) | `overlay:environment.md` | X-INFO with a proposed default; log source absent → `none` |
| Repository parameters: base branch, PR host, test and build commands, per repository | `binding:pr_base`, `binding:pr_host`, `binding:test_cmd`, `binding:build_cmd` | X-INFO |
| Repository conventions: component map, repository ownership | `overlay:conventions.md` | X-INFO |
| Design frame | ticket link | needed only when the symptom is visual |

**Outputs.** The brief's 14 outputs map to these rows and to the report sections.

| Output | Location | Produced by |
|---|---|---|
| Intake: problem summary, expected vs actual, steps, ACs, missing information | run `intake.md` | S0.2 |
| Context map: components, APIs, services, dependencies on the symptom's path; affected components | run `context-map.md` | S1.3, S2.3 |
| Candidate causes, then the hypothesis table | run `diagnosis/hypotheses.md` | S1.4, S2.1 |
| Reproduction spec | EP-repro-suite folder (git-ignored, R2-D5), with a copy in run `evidence/`; the team suite only when G2.8 approves it | S1.6, S3.2 |
| Reproduction record (steps, environment, build, k/N, observation) | run `evidence/` | S1.6, G1.7 |
| Diagnosis: root cause, attribution, confidence | run `diagnosis/` | S2.2–G2.4 |
| Go-ahead sheet: fix strategy, ACs, risks and side effects, repositories, estimate | run `plan.md`; route L also project `changes/NNN-<slug>/` after G2.8 | S2.7, S2.9 |
| Fix commits with red-then-green tests | one fix branch per repository | S3.2–S3.4 |
| Tests run and the AC matrix | run `evidence/`, `verification/ac-matrix.md` | G3.5, S4.1–G4.4, S5.2 |
| Review findings | called `code-review` run (EP-review until Phase 4) | S5.1 |
| Ship sheet: rendered PR bodies and ticket comment | run `ship/` | S5.3 |
| Pull requests; ticket comment with evidence | PR host; tracker | S5.5, S5.6 |
| Report; run state | run `report.md`; Vault `projects/<id>/tickets/<subject>/runs/` | SF.1; runtime |

## 3. Playbook draft

*Candidate* end state of v1 (R2-D17). A `Load: skill:<name>` below names the method: until an on-evidence slice extracts that skill, the step runs the inline section of the playbook that §1 maps it to (R2-D12).

### 3.1 Frontmatter

```yaml
name: "bug-resolution"
description: >-
  (the trigger text of §2)
compatibility: "Needs shell, git, a tracker connector and browser automation; optional design-tool and observability connectors."
metadata:
  eos-kind: "playbook"
  eos-version: "0.1.0"
  eos-maturity: "draft"
  eos-origin: "historical-pattern-analysis P01"
  eos-owner: "owner"
  eos-requires: "skill:playbook-runtime"
  eos-bindings: "pr_base, pr_host, test_cmd, build_cmd"
  eos-profiles: "core"
  eos-review-by: "2027-02-06"
```

`metadata.eos-requires` lists only the components that exist when v1 runs (R2-D12): `playbook-runtime`, from the Phase 3 runtime slices. Each skill of §4 joins it in the MINOR version that extracts it. `playbook:code-review` joins when Phase 4 ships; until then S5.1 runs EP-review. `agent:reviewer` joins when the Phase 4 slice that writes the `reviewer` profile ships; until then route L's S2.6 uses EP-research (§5). The `researcher` role is EP-research (the harness's built-in read-only explorer) until a role file exists. These extension points are lint-exempt until then (R1-D12).

### 3.2 Objective and roles

**Objective.** One reported defect is reproduced in the target environment (or reported as not reproduced with its limits), its root cause is confirmed with attribution, and it is fixed under a red-then-green test, rerun green, proven against every approved acceptance criterion and, after the owner's ship decision, delivered as reviewed pull requests on the right base.

| Role | Does | Steps and gates |
|---|---|---|
| Executor (main session) | Every step not assigned below, and every gate record | all |
| Owner | Go-ahead and ship decisions; answers escalations | G2.8, G5.4 |
| `researcher` (EP-research) | Read-only reading when a step needs more than 300 lines of logs or traces or more than 2 repositories; reason: isolation of noisy reading. A request that asks to investigate covers it (R1-D11, OD-4) | S1.3, S2.2 |
| `reviewer` | Route L design review (EP-research until Phase 4, §5); code review only inside the called `code-review` run, which dispatches it (model b, R1-D6) | S2.6; S5.1 (indirect) |
| `verifier` | Not used: the reproduction rerun is the AC-1 evidence and the review buys the independence | — |

### 3.3 Start

| Step | Goal → Success | Load | Action (bounded) | Evidence | Advance · stop · on failure |
|---|---|---|---|---|---|
| S0.1 Find or create the run state | Standard block of the template; subject key = ticket key, else a slug of the title | skill:playbook-runtime | Standard | none | Standard |
| S0.2 Read the ticket | `intake.md` → problem summary (one sentence), expected vs actual, steps, environment hints, ACs (or "none"), frame links, comments in date order, last-update time; every field filled or in the missing-info list with a proposed default | skill:ticket-intake | Needs: tracker connector; fallback: the owner pastes the text, external claims `probable`. Missing-info checklist: steps, environment, role, tenant, flag state, build | E-S0.2 (external) | default · unreadable after one retry → X-DEP |
| S0.3 Choose the route and estimate | Route and minutes recorded → route M or V (L is decided at D2.5); P1–P2 firm, P3–P5 provisional | none | V when the request asks for a rerun after a deploy and the run state or the EP-repro-suite index holds a spec for the subject key; otherwise M. Print the scope line (goal, route, estimate, missing-info defaults) as a progress line ([R-PROG-01](../../../rules/index.md)) | E-S0.3 (inspection) | default → S1.1 |

**G-SCOPE folds into G2.8** (R1-D11, OD-10). P1 and P2 make no repository edit (R2-D5): S1.1 works in a detached throwaway worktree, the spec stays in the EP-repro-suite folder, other artifacts in the run folder, and the only dispatches are read-only (EP-research; on route L the design reviewer, [gaps.md](gaps.md) B-GAP-14). Without a request to investigate, G-SCOPE blocks before S1.1; X5 reopens the go-ahead with the delta.

### 3.4 Phases and routes

| Phase | File | Goal | Exit gate | Skipped on route |
|---|---|---|---|---|
| P1 Reproduce | phases/01-reproduce.md | Context mapped, candidate causes listed, symptom observed by a repeatable method at a recorded build and environment | G1.7 | V: S1.1, S1.3–G1.7 |
| P2 Diagnose | phases/02-diagnose.md | Root cause confirmed with attribution; go-ahead given; fix workspaces ready | G2.8 | V |
| P3 Fix | phases/03-fix.md | Smallest fix under a red-then-green test; related checks and build green | G3.5 | V |
| P4 Verify | phases/04-verify.md | Reproduction green, every AC proven, suite no worse than the baseline | G4.4 | V: S4.2 |
| P5 Deliver | phases/05-deliver.md | Reviewed and revalidated diff; ship decision; PRs and ticket comment as approved | G5.4 | V: S5.1, S5.2, S5.5 |

| Route | When (observable) | Skips | Adds |
|---|---|---|---|
| M | Default: fix in one or two repositories without a contract or data-model change | S2.6 | — |
| L | D2.5: the fix changes a contract between repositories or a data model | — | S2.6 design review before the go-ahead; plan file in `changes/NNN-<slug>/` as the first repository edit at S2.9; one phase per session ([R-DEL-05, R-CTX-01](../../../rules/index.md)) |
| V | S0.3: rerun after a deploy, spec found by subject key | S1.1, S1.3–G1.7, P2, P3, S4.2, S5.1, S5.2, S5.5 | S4.1 runs the indexed spec headless against the deployed TEST build; G5.4 carries the comment only |

Slices: `G-SLICE` only when the go-ahead or an X5 delta approves more than one slice.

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
| S4.3 Prove each acceptance criterion | `verification/ac-matrix.md` → one row per G2.8 AC with method and evidence ID | skill:ac-verification; `#parity` only if the ticket links a frame and the symptom is visual | AC-1 reuses E-S4.1; adjacent-flow rows run their specs. Parity reads the frame inventory of `figma-analysis`; until that skill exists, parity rows stay `probable` | E-S4.3 (test, reproduction) | default |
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

## 4. Skills required

*Candidate* end state (R2-D17); the roadmap is canonical for slices. Every skill but `playbook-runtime` is extracted from v0 only on evidence (§1, R2-D12).

| Skill | Kind | Source asset | One-line spec | Loaded at | Built in |
|---|---|---|---|---|---|
| `playbook-runtime` | new | the standard's formats; run-state ideas from the owner's kit | Run state, gates, evidence, exceptions, decision sheets, escalation, progress lines | S0.1 | Phase 3 runtime slices |
| `ticket-intake` | consolidate | personal grooming and AC-authoring skills (intake part) | Any tracker, URL or text → `intake.md` with problem summary, expected vs actual, ACs, comments, missing-info list; `#recheck` diff | S0.2, S3.1, S5.3 | Phase 3, on evidence |
| `ticket-communication` | new | the owner's QA replies and root-cause notes | Rendered comment: reproduction, attribution, evidence, QA steps; English | S5.3 | Phase 3, on evidence |
| `hypothesis-debugging` | new | research: systematic debugging, bugfix spec shapes | `#seed` candidate causes with predictions; hypothesis table, discriminating checks, attribution, confirmed vs probable; `#stuck` | S1.4, S2.1, S2.2 | Phase 3, on evidence |
| `tdd-loop` | wrap | personal coder and TDD assets; team-owned test skills stay in their repositories and win through EP-tests | Failing test first, smallest change, related tests | S3.2 (when EP-tests is absent) | Phase 3, on evidence |
| `e2e-reproduction` | consolidate | the owner's browser-automation harness notes and browser-verification assets | `#ui` browser spec (headed first run, headless reruns), `#backend` entry-point test with recorded downstream responses, `#rerun`; environment-health fallback | S1.6, S4.1 | Phase 3, on evidence |
| `ac-verification` | consolidate | personal AC-review assets; team-owned AC skills are wrapped, not retired | AC matrix with evidence per row; matrix checker computes coverage; `#parity` reads the `figma-analysis` inventory; `#plan` | S4.3, G4.4 | Phase 3, on evidence |
| `review-findings` | new | the owner's finding-validator agent | Loaded by the `reviewer` inside `code-review`, not here | — | Phase 4 |
| `figma-analysis`, `delivery-slicing` | — | — | Not loaded: parity consumes the `figma-analysis` inventory once it exists; X5 slices come from the runtime's X-SCOPE format | — | Phase 5 |

## 5. Extension points

The playbook names only "tracker", "PR host" and "TEST environment". Each extension point reads its delta at that step only, by the variance model of [project-isolation §5](../../architecture/project-isolation.md#5-when-projects-differ--the-variance-model): a method delta from `projects/<id>/extensions/bug-resolution/<EP>.md` (or the team's own rules and skills), a fact from the maps, a value from `bindings:`; none may remove a gate. Project values are in Vault os-plan/designs/bug-resolution/bindings.md. An extension point whose value names a project skill (EP-tests, EP-workspace, EP-pr) is checked against that project's skill list, not against `eos-requires` ([gaps.md](gaps.md) B-GAP-10).

| EP | Step | The overlay supplies | Default when absent |
|---|---|---|---|
| EP-workspace | S1.1, S2.3, S2.9, finish | How to create a detached investigation worktree and a fix branch per repository; dependency install; safe removal (a linked dependency folder is unlinked first) | plain `git worktree add`; install command → X-INFO |
| EP-env-probe | S1.2, S1.6 | TEST health probe and its pass signature; browser mode of the first reproduction | headed first run; probe → X-INFO |
| EP-repro-suite | S0.3, S1.6, S3.2, S4.1 | Where specs live and run (R1-D12, R2-D5): the team suite when one exists, else the project's personal e2e folder in the worktree, registered in `environment.md` and ignored with no tracked change (`.git/info/exclude`) ([stores-and-layout.md](../../architecture/stores-and-layout.md#per-path-responsibility-table)), its harness copied in from the template folder `conventions.md` names; specs are copied to the run folder as evidence; the index by subject key | X-INFO proposing the worktree's git-ignored e2e folder for `environment.md` |
| EP-logs | D1.5, S2.2 | Log and trace source per environment, or `none` | `none`: log checks skipped, claims `probable` |
| EP-research | S1.3, S2.2; S2.6 until Phase 4 | The read-only research agent until the `researcher` role exists; at S2.6 the route L design reviewer, briefed with the [R-DEL-05](../../../rules/index.md) checks, until the `reviewer` profile ships | the harness's built-in explorer |
| EP-tests | S3.2, S5.1 | The project's own test-writing skill; it wins over `tdd-loop` | `skill:tdd-loop` |
| EP-checks | S1.1, G3.5, S4.2 | Lint and type-check steps around `binding:test_cmd` and `binding:build_cmd`; environment variables required before trusting green; baseline cache keyed by base SHA | X-INFO |
| EP-review | S5.1 | Until Phase 4: a local-diff reviewer prompt that never posts or approves; afterwards `playbook:code-review` with the project's lenses | in-session review, verdicts `by: self` |
| EP-pr | S5.5 | PR host procedure and body format | X-DEP |
| EP-media | S5.6 | Where media goes on the tracker and the size limit; media are captured with test identities only and never committed to the Vault | links only |

# Audit: bundled files and progressive disclosure of the four Engineering OS playbooks

Date: 2026-11-06. Scope: `C:/Projects/engineering-os/playbooks/` (bug-resolution, feature-development, pr-review, pr-feedback, `_shared/`), compared with the earlier snapshot `C:/Projects/eos-vault/metrics/evals/skill-creator/skill-snapshot/playbooks/` and the skill-creator "Skill Writing Guide" (three loading levels; SKILL.md under 500 lines; every reference pointed to from SKILL.md with a "when to read" condition; a table of contents only for references over 300 lines; one reference per variant). Read-only audit. Nothing was edited. Paths are relative to `playbooks/` unless stated otherwise.

## 0. Summary

| Playbook | Sheets sufficient? | Lines at S0 | Lines on demand (bundled) | Out-of-bundle reads in every run |
|---|---|---|---|---|
| bug-resolution | Gaps (minor on the go-ahead sheet, medium on the ship sheet) | 276 | 305-313 | gates-and-evidence.md (146) and the bug-resolution design README (310) at G-DOD |
| feature-development | Gaps (medium: slots the step requires are missing) | 315 (272 on route S) | 274-282 | gates-and-evidence.md (146) |
| pr-review | Gaps (medium: verdict body, dropped and adjacent slots) | 266, plus 47-55 host procedure at step 5 in every run = 313-321 | 190 | gates-and-evidence.md (146) |
| pr-feedback | Gaps (medium: replies sheet does not fit how GitHub works) | 410-418 (host procedure and comments-capture both load at S0) | 171 | gates-and-evidence.md (146) |

S0 = SKILL.md + `shared/run-contract.md` (133) + `shared/state.yaml` (41, read when the run state is created) + every file S0 reads. "On demand" = bundled files that a later step reads. The host procedure is one of `host-bitbucket.md` (47) and `host-github.md` (55), chosen by `pr_host`, so the range is 47-55.

What works: there is no orphan file, and no pointer leads to a missing bundled file. Almost every reference is pointed to from the step that needs it, with a "read when" condition repeated in the file's own first line. The host procedures follow skill-creator's "domain organization" pattern: only one is read. Examples sit in `references/` and the fillable sheets in `assets/`. No SKILL.md is close to 500 lines (the largest has 143). Compared with the snapshot (739 lines, no `references/`), the bundle grew to 1646 lines, but 700 of the new lines load only when needed. S0 grew by +10 lines (pr-review) up to about +155 (pr-feedback).

What does not work: (1) the Finish step of every run depends on documents outside the bundle; (2) three things described as "shared" are not actually shared: AC-V, the render check and the default review brief; (3) the ship-type sheets leave out things the owner must decide on, chiefly whether the base branch is a default, which items are blocked as X-DEP, the render-check result and the bodies the host requires.

## 1. File tables

### 1.1 `_shared/`

| Path | Lines | Loaded when | Pointed from | Verdict |
|---|---|---|---|---|
| `_shared/run-contract.md` | 133 | S0, every run | every SKILL.md step 0 / S0.1 | Keep eager. Trim the duplicates (§5 below). Inline H-1..H-5. The outward part could become lazy (§5). |
| `_shared/state.yaml` | 41 | When the run state is created (contract §4:55) | contract §4:55 | OK. Its comment does not mention `next: END`, which H-5 requires. |
| `_shared/host-bitbucket.md` | 47 | Before the first PR-host call (contract §10:129) | contract §10; bug-res:84; feature:74; pr-review:43; pr-feedback:37 | Good variant split. Repeats contract §10 Create/Errors (host §2, §4). |
| `_shared/host-github.md` | 55 | Same | Same | Same as above. |

### 1.2 bug-resolution

| Path | Lines | Loaded when | Pointed from | Verdict |
|---|---|---|---|---|
| `SKILL.md` | 102 | Trigger | n/a | OK. Bindings table column "When missing" (27-36) copies contract §2:21-28. |
| `assets/go-ahead.md` | 23 | Step 14 | SKILL:67 | Gaps: meaning of a B answer; item-4 default; a third fix option (§2.1). |
| `assets/ship.md` | 24 | Step 21 | SKILL:83 | Gaps: base marked as default, base check, X-DEP items, time (§2.1). |
| `assets/closing.md` | 42 | Step 23 | SKILL:89 | OK. The DoD slot (27) depends on an out-of-bundle list. |
| `references/reproduction.md` | 35 | Step 10 (and the N rule at 18) | SKILL:59, 76 | Good. |
| `references/diagnosis.md` | 26 | Step 12 | SKILL:65, 66 | Good. |
| `references/evidence-records.md` | 45 | Steps 11, 19, 21 | SKILL:60, 77, 83 | Split it. It holds three templates (assets) and two shared concerns: the AC matrix belongs to AC-V and the render check to the outward contract. |
| `references/example-go-ahead.md` | 45 | Step 14 | SKILL:67 ("shows a finished one", with no read condition in SKILL; the file's line 3 has one) | OK. Add "read when" to the pointer. |
| `references/review-brief.md` | 18 | Step 20, only without an EP-review | SKILL:34, 82 | Merge into `_shared/review-brief.md` (§4). |

### 1.3 feature-development

| Path | Lines | Loaded when | Pointed from | Verdict |
|---|---|---|---|---|
| `SKILL.md` | 98 | Trigger | n/a | Routes S/M/L (34-36) are duplicated in routes-and-slices.md:7-11. |
| `assets/go-ahead.md` | 24 | Step 10 | SKILL:49 | Gaps: R-DEL-06, route-L review, frame-link request, model choice (§2.2). |
| `assets/ship.md` | 26 | Step 18 | SKILL:73 | Gaps: render check, X-DEP, base marked as default, tracker condition (§2.2). |
| `references/routes-and-slices.md` | 43 | Step 5 "when the route is M or L" and step 10 | SKILL:37, 49 | M is the default, so this is effectively an S0 load. Point to it from step 10 only (§3). |
| `references/impact-map.md` | 30 | Step 8 | SKILL:47 | Good. |
| `references/acceptance.md` | 47 | Step 9 | SKILL:48 | Good. A few generic lines could go (unit/e2e definitions, 20-23). |
| `references/example-go-ahead.md` | 38 | Step 10 | SKILL:49 | Item 6 letters contradict the template (§2.2). |
| `references/ac-verify.md` | 39 | Step 15, G3.4 fail | SKILL:66, 67 | Called "shared" (line 3, SKILL:66), but bug-resolution never reads it. Move it to `_shared/` (§3). |
| `references/review-brief.md` | 23 | Step 17, only without an EP-review | SKILL:72 | It is a template filled in braces (line 3), so by definition an asset. Merge into `_shared/review-brief.md`. |

### 1.4 pr-review

| Path | Lines | Loaded when | Pointed from | Verdict |
|---|---|---|---|---|
| `SKILL.md` | 92 | Trigger | n/a | Line 23 design path lacks the `$EOS_CORE/` prefix. |
| `assets/review-sheet.md` | 36 | Step 17 | SKILL:65 | Gaps: verdict body, ticket-comment file, dropped and adjacent slots, multi-PR prefix (§2.3). |
| `references/lenses.md` | 35 | Step 13 | SKILL:56 | Read in every run that reaches P2. Keeping it lazy is acceptable (runs that stop on X-DEP or the round limit skip it). |
| `references/finding-record.md` | 70 | Step 14, step 15 | SKILL:57, 63 | Split: the refuter brief (50-68) is an asset to fill. |
| `references/example-review-sheet.md` | 49 | Step 17 | SKILL:65 | Shows a "Dropped:" line (28) that the template does not have. |

### 1.5 pr-feedback

| Path | Lines | Loaded when | Pointed from | Verdict |
|---|---|---|---|---|
| `SKILL.md` | 143 | Trigger | n/a | The longest. "How to read this" (21) and S0.3 (31) repeat contract §2/§8 and the frontmatter binding list. |
| `assets/feedback-sheet.md` | 30 | S1.3 | SKILL:63 | The best of the four sheets: line 30 says what each answer does. Minor gaps (§2.4). |
| `assets/replies.md` | 30 | S3.3 | SKILL:92 | Gaps: GitHub re-request and conversation threads; owner-question reply; render check (§2.4). |
| `references/comments-capture.md` | 46 | S0.6, every run | SKILL:44 | Its redaction list (26-34) conflicts with contract §4a and should move there (§3). |
| `references/triage.md` | 41 | S1.1 when a label is unclear | SKILL:59 | The file also claims S1.2 grouping (3); SKILL:61 does not point to it. |
| `references/verify.md` | 28 | S1.2, S2.4 | SKILL:61, 78 | Lines 26-28 repeat S2.3 (SKILL:76). |
| `references/example-feedback-sheet.md` | 42 | S1.3 | SKILL:63 | Consistent with the template. |

## 2. Sheet sufficiency (check 1)

The test applied: given only SKILL.md and the template, can a fresh model produce a sheet that the owner answers without asking back?

### 2.1 bug-resolution

Go-ahead (`assets/go-ahead.md`): **mostly sufficient.**
- Present: the diagnosis with its status, attribution, reproduction, repositories with base (binding or default), risks and side effects, safety net, planned outward actions, defaults taken, other findings, estimate, the conditional items 5-8, and the rule for answering (line 23).
- Missing: what a **B ("go with changes")** answer does on items 1 to 3 (is the sheet reprinted, or does the run continue?). `feedback-sheet.md:30` has the model wording.
- Missing: the **item-4 default** "A as listed", which SKILL:68 relies on.
- SKILL:67 allows **up to 3 fix options**, but template item 2 (line 15) uses C for "stop", so there is no slot for a third option.
- No **base SHA and fetch age** (feature-development has `origin/pr_base at short SHA, fetched {age}`).
- No slot for a **ticket claim found wrong** (diagnosis.md:16 says such a claim goes on the sheet as a fact).
- Placeholders are consistent between SKILL, template and example. The renumbering from the snapshot (items 5-8) is handled: the security item is referred to by name, not by number.

Ship (`assets/ship.md`): **gaps.**
- Every outward item has its body file (`ship/pr-{repository}.md`, `ship/ticket-comment.md`). Uploads carry no body, which is correct.
- Missing: the **base-check fact** (merge-base equals the base SHA; only this run's commits), although step 22 runs that check and feature-development's ship.md:8 shows the result.
- PR item line 12 shows `base {pr_base}` without "(binding | default | corrected at go-ahead)". Contract §2:25 calls a wrong base "the most expensive mistake of a PR".
- No form for an **X-DEP item** (no route, no EP-pr). The owner cannot tell a missing item from a blocked one.
- No time planned vs spent. No "recommended" marker, although SKILL:83 asks for one.
- The template does not say that a C answer goes to Next.
- The sheet's file name is unspecified ("in `ship/`", SKILL:83). feature-development names it `ship/sheet.md`.

### 2.2 feature-development

Go-ahead (`assets/go-ahead.md`): **gaps.** SKILL step 10 (49) and step 7/8 require these, and the template has no slot for them:
- **today vs proposed** for a documented rule that changes ([R-DEL-06]);
- the **route-L design review** (`design-review.md`: boundary rows, rollout order, open questions);
- the **request for frame links or screenshots** when `design` is `kind: none` (step 7, 46). The example puts it in "Defaults taken" (example:24), so the owner has nothing numbered to answer;
- the **choice between two canonical models** (step 8, 47; impact-map.md:8). Only the generic item 7 can carry it.

Other problems:
- Item 6 has contradictory letters: the template (21) says "A) yes B) use a test double instead C) no", while the example (32) says "A) yes, test double B) also turn the flag off C) skip". A model copying the example inverts the safety-net meaning ([R-SAFE-01]).
- Template line 24 does not say what a B answer does, or that an unanswered 5-7 blocks only the slices that depend on it.
- No "Other findings" slot. bug-resolution has one, and impact mapping also finds defects.
- Present and good: the slices with files, minutes, test level and what they leave out; plan A/B; proof needs per AC group; bases with fetch age; defaults taken.

Ship (`assets/ship.md`): **gaps.**
- The PR body file is present, with the plan-B suffix. The ticket comment file is present.
- Missing: a **render-check** fact. SKILL step 18 (73) never asks for a render check, but step 19 (74) cites the "undefined" incident it prevents.
- Missing: an X-DEP form, and "(default)" on `base {pr_base}`.
- Item 3 lacks "{Only with a tracker}", although SKILL:73 says there is none under `kind: none`. The ticket comment file lacks `-S<n>` under plan B (SKILL:54).
- Present and good: base check, deploy order, time, parity.

### 2.3 pr-review

Review sheet (`assets/review-sheet.md`): **gaps.**
- **Verdict body**: GitHub `--request-changes` requires a body (host-github.md:43), and a dismissal needs a message. Item 3 (33) names no `ship/V.md`, so a fresh model either posts with no body (422) or invents one the owner never saw (contract §9 "Final body seen").
- **Ticket comment** item 4 (34) has no `ship/` file and no tracker-write route.
- No slot for **dropped candidates** (the example has "Dropped:" at 28; the template only counts them at 14), and none for **adjacent observations** (lenses.md:34, finding-record.md:13 `A<n>`).
- **Several PRs printed together** (SKILL:74): no item prefix such as pr-feedback's `412/3.1A`, so "2A" is ambiguous.
- The template does not say that a B answer is re-rendered and shown again (the bug and feature ship sheets do). The limit "at most 10 inline" (SKILL:65) is not on the template.
- Present and good: head moved / range, existing review state, stated condition quoted, verdict proposal with "already ..., no change", group line `1.*`, findings with failure path.

### 2.4 pr-feedback

Feedback sheet (`assets/feedback-sheet.md`): **sufficient.**
- Every element S1.3 lists has a slot, and line 30 says what A, B, C and an unanswered item do.
- Minor: no multi-PR prefix guidance, although S0.4:35 defines `412/3.1A`. No slot for the ticket's acceptance items (S0.5:42). Item 7 (e2e) is never mentioned in SKILL or in G1.1, and the effect of leaving items 6 and 7 unanswered is not stated.

Replies sheet (`assets/replies.md`): **gaps.**
- **Re-request**: host-github.md:44 re-requests with `gh pr edit --add-reviewer` and no body, while Bitbucket uses a comment (host-bitbucket.md:38). The template always drafts `ship/re-request.md` (15, 27).
- **Conversation comments on GitHub** have no reply call (answer with a summary comment that links them, host-github.md:41) and cannot be resolved (42). Items 2.n and 3.n assume every thread can be replied to and resolved.
- **Owner-question threads** (feedback 5.n) have no draft form (decision relayed, or a question back to the reviewer).
- No render-check fact. The merge item 6 has no rendered commit message ([R-GIT-01]: messages through a file).
- Present and good: the body file for every reply, the description and the re-request; the push before replies; a "fixed in" reply only once its SHA is on the remote (30); the PR state re-read.

## 3. Lazy loading and content placement (checks 2 and 3)

Pointers with no "read when", or with a weak one:
- bug-res SKILL:67 → example-go-ahead.md (the file itself has the condition).
- feature SKILL:37 "read when the route is M or L": M is the default, so this makes 43 lines an S0 load. The only thing step 5 needs is the route table, which SKILL:34-36 already holds (duplicated in routes-and-slices.md:7-11). **Fix:** delete the table in the reference and point to it from step 10 only (slicing, plan A/B), plus the route-L section when L applies. This saves 43 lines at S0 for most runs.
- pr-feedback triage.md:3 says it is also read for grouping (S1.2), but SKILL:61 does not point to it there.
- feature SKILL:21 and 23, and pr-review SKILL:23, name design and research documents with no "not needed to run" note, so a model may open them (feature design README 51, use-case-scan 65, code-review README 48). pr-review:23 also lacks the `$EOS_CORE/` prefix.

Out-of-bundle reads that every run makes (the largest hidden cost):
- contract §5:94: G-DOD requires "H-1 to H-5 of gates-and-evidence.md §3". That is a 146-line standard outside the skill, needed in every run of all four playbooks. H-1..H-5 are 5 short lines (gates-and-evidence.md:62-66). **Inline them.**
- bug-res SKILL:89: G-DOD over "DOD-1 to DOD-12 of `$EOS_CORE/docs/designs/bug-resolution/README.md` §3.6". That is a 310-line design document. The other three playbooks inline their DoD list (5 lines each). **Inline the 12 DODs** into Finish, or into closing.md:27. The design's evidence IDs (E-S4.1, E-S5.2, ...) also do not match the SKILL's step numbers (see below).
- X-REPEAT, X-DEP and X-SCOPE semantics are defined only in the out-of-bundle `branching-and-exceptions.md` §4. X-REPEAT is used by bug-res G4.4 (78) and pr-feedback G2.1 (82) with no in-bundle meaning. Only feature-development defines X-REPEAT options (ac-verify.md:34-39). Proposed `_shared/exceptions.md` (§4).
- The evidence-ID format (`E-<step or gate ID>[-<n>]`) and the evidence kinds (command, test, reproduction, inspection, human, external) live only in gates-and-evidence.md §5. bug-resolution uses design-era IDs (E-S1.2 at step 9, SKILL:58; E-S5.3 at step 21, SKILL:83; E-S4.1 and E-S3.3 in evidence-records.md:29-31) that do not match its own step numbers 1-24. **Add one line to contract §4** and renumber.

Facts stated twice (R-SSOT-01):

| Fact | Places | Keep in |
|---|---|---|
| Missing binding: default, "Defaults taken", `probable`, never stops before the go-ahead | contract §2:20 and §8:115; bug-res:25 plus table column 27-36; feature:30; pr-review:31; pr-feedback:21, 31 | contract §2 (§8 cites it) |
| AC matrix format | bug-res evidence-records.md:25-34 (columns AC, Expected, Method, Evidence ID, Status at HEAD); feature ac-verify.md:18-30 (ID, Method, Evidence, Status, D-rows, Note) | `_shared/ac-verify.md` |
| Render check | bug-res evidence-records.md:36-45; pr-review SKILL:65 inline; host read-back checks (host-bitbucket:30, host-github:36); absent from feature and pr-feedback | contract §9, or `_shared/outward.md` |
| Default review brief | bug-res review-brief.md; feature review-brief.md; pr-feedback S2.5:80 points to "core passes of contract §7", which **contract §7:111 does not contain** | `_shared/review-brief.md` |
| Redaction patterns and placeholder | contract §4a:78 `<redacted:kind>`; comments-capture.md:26 `[redacted:<kind>]` plus a generic secret-pattern list that ticket text and logs also need | contract §4a, with one placeholder format |
| Routes S/M/L | feature SKILL:34-36; routes-and-slices.md:7-11 | SKILL |
| PR create / errors | contract §10:132-133; host-bitbucket §2, §4; host-github §2, §4 | host procedures (the contract keeps the pointer and the base rule) |
| "List shows every thread open" (Bitbucket) | pr-feedback SKILL:44; comments-capture.md:7; host-bitbucket:26, 45 | host procedure |
| Related checks of S2.3 | pr-feedback SKILL:76; verify.md:26-28 | SKILL |
| Run-state bookkeeping | contract §4:56-74, and again in §4a:83-84 ("Keep current", "Side effects" sit under the Redaction heading); bug-res SKILL:44 | contract §4 |
| Finish boilerplate (stop PIDs, worktree removal, G-LEARN, Vault sync) and the progress-line section | all four SKILLs (bug 89-94, feature 79-90, review 78-83, feedback 107-132) | a contract "Finish" section |
| which-lite project step | all four S0 | contract §1 |

Classification (assets/ means "the run fills it"):
- feature references/review-brief.md ("fill the braces and pass it", line 3) is an asset.
- pr-review finding-record.md:50-68, the refuter brief saved to `subagents/`, is an asset.
- bug-res evidence-records.md holds the G1.7 record template, which is an asset.

Generic know-how that could be trimmed (low value, a few lines each):
- acceptance.md:20-23 (what unit, e2e and manual mean);
- impact-map.md:6-7 ("tests near the area", "producer before consumer", also stated in routes-and-slices:19);
- lenses.md core-pass checklists. Keep them: they enforce coverage rather than teach.

## 4. Missing context documents (check 4)

| Gap (step) | Evidence | Proposed file | Read when | Outline |
|---|---|---|---|---|
| Default review brief for pr-feedback; two diverging briefs elsewhere | pr-feedback:80 → contract §7 has no passes; bug-res and feature briefs differ | `_shared/review-brief.md` (replaces both review-brief.md files) | At the review step, when `extensions/<playbook>/EP-review.md` is missing | Role and limits (read-only, ≤15 lines, [R-AGT-02]); common inputs (combined diff base→HEAD per repository, run folder); per-playbook inputs (bug: root-cause claim, G1.7, red tests; feature: acceptance.md, ac-matrix; pr-feedback: comment table, fix list, diff anchor→HEAD); core passes (intent or cause, tests fail without the change, scope, regressions and contracts, safety); return line format; "findings stay probable" |
| AC verification shared in name only | feature:66, ac-verify.md:3 vs bug-res:77 | `_shared/ac-verify.md` (moved) | bug-res step 19, feature step 15 | As now, plus one matrix format with an `Expected` column; bug rows (AC-1 = reproduction rerun N/N, AC-p parity); X-REPEAT options moved to exceptions.md |
| Outward rules and render check scattered; ship sheets miss slots | §2 above | `_shared/outward.md` (contract §9 + §10 Route/Create pointer + render check) | When the first sheet with outward items is written (bug 21, feature 18, review 17, feedback S3.2), and before the first PR-host write | One item per repository and action; A/B/C and what follows each; group line; rendering to `ship/`; the render-check patterns and record; slots every outward sheet carries (base with binding/default, base check, X-DEP items with their body file, render check, Not done); read-back; the pointer to the host procedure. The branch-base rule moves to contract §2a, where branches are cut. |
| Exceptions undefined in the bundle | X-REPEAT at bug 78, feedback 82; X-DEP and X-SCOPE semantics | `_shared/exceptions.md` | When a gate fails twice, a dependency is missing, scope grows, or budget or context runs out | Table: trigger, action, what the owner gets, ledger record, for X-INFO (move from contract §8), X-DEP, X-REPEAT (Waive / Defer / Re-plan, generalised from ac-verify.md:34-39), X-SCOPE, X-BUDGET (R-DEL-02 vs R-CTX-01 handoff), Environment down |
| How to size an estimate (scope line, go-ahead item 3, pr-review per PR) | No playbook says how; only caps ([R-DEL-01]) and the pr-review "about 11 min per PR" | `_shared/estimating.md` | When the scope line or an estimate item is written | Baseline minutes per activity (from the use-case-scan medians), add-ons (a second repository, e2e, design parity, a refuter); slice cap; `stop_at_min`; record planned vs spent in report.md so G-LEARN can calibrate |
| Design inventory and parity (feature step 7, G3.4) | Step 7 is one line; parity method "manual" | `feature-development/references/design-inventory.md` | When the ticket links a design | Find frames first through the binding; row granularity (screen, state, element: layout, copy, spacing, icon, breakpoint); D-row table format; parity method (capture at the frame's viewport, side by side, tolerance); what counts as a deviation; `kind: none` (screenshots, ask for the links) |
| Parallel PR reader brief (pr-review "pode paralelizar") | SKILL:35, with no brief | `pr-review/assets/reader-brief.md` | When the owner asks for parallel review | Goal (steps 5-14 for one PR), inputs (PR, run folder, bindings), may write only its own run folder, acceptance (evidence files), done condition, ≤15-line return |
| Judging an automated false positive (pr-feedback) | triage.md:27-29 is three sentences | A section in `pr-feedback/references/triage.md` (no new file) | Read with triage | Adopt pr-review's refutation method (finding-record.md:57-60): upstream guard, caller never passes the input, a test covers it, a flag gates it, a framework guarantee; cite `path:line` |
| Tracker comment write and read-back (bug 22, feature 19, pr-review item 4) | Contract §9:125 asks for a read-back; no procedure covers the tracker's markup | Optional `_shared/tracker.md`, or require it in the project's tracker adapter | Before the first tracker write | Markdown to tracker-markup conversion, length limit, read-back comparison, never transition |

## 5. Shared files (check 5)

`run-contract.md` (133 lines) loads in every run. Section by section:
- **Every run**: §1 (6), §2 (17), §4 (27), §4a (9), §5 (12), §6 (9), §8 (4).
- **Bug, feature and feedback only**: §3 (9).
- **Only when the workspace binding is missing, or a detached tree is needed**: §2a (8).
- **Only at the review step, never in pr-review**: §7 (3).
- **Only once a sheet with outward items or a PR-host call comes**: §9 (8) and §10 (7).

Verdict: lean enough to stay eager. The size is not the problem; the duplication and the out-of-bundle dependencies are. Recommended:
1. Inline H-1..H-5 into §5 (+5).
2. Add the evidence-ID line to §4 (+1).
3. Move the stray "Keep current" and "Side effects" bullets (83-84) out of §4a and dedupe them with §4 (−2).
4. Delete §10 Create and Errors (132-133), which the host procedures already hold (−2). Move "Branch base" (131) into §2a.
5. Move the redaction pattern list from comments-capture.md into §4a (+4, −8 in the reference).
6. Add a short "Finish" section that the four SKILLs cite (+4, about −12 across the SKILLs).

Making §9 and §10 lazy as `shared/outward.md` pays off only together with the render check and the sheet slots of §4 above. Then it saves about 15 lines at S0, removes three duplicates and gives every outward sheet the same required facts. Leave §2a eager: most runs use the default recipe. `state.yaml` could be copied by a script instead of read (41 lines), which is low priority.

Expected S0 after the fixes:
- bug-res about 270, and no 456 lines of out-of-bundle reads at Finish;
- feature-dev about 265 (−43 from routes-and-slices, −5 from deduplication);
- pr-review about 260 + host;
- pr-feedback about 400. To go further, move the S0.4 second-round and several-PRs bullets into comments-capture.md, which already owns the second-round filter.

## 6. Ranked fix list

**High**
1. Make G-DOD self-contained. Inline H-1..H-5 into contract §5:94 and DOD-1..12 into bug-res Finish (SKILL:89, closing.md:27). Today every run opens gates-and-evidence.md (146 lines), and bug-resolution also opens a 310-line design README.
2. Create `_shared/review-brief.md` and point bug-res:82, feature:72 and pr-feedback:80 to it. pr-feedback's fallback currently points to "core passes of contract §7", and §7 has none.
3. Make AC-V really shared. Move ac-verify.md to `_shared/`, point bug-res step 19 (77) to it, and delete the second matrix format (evidence-records.md:25-34). Fix the false "bug-resolution calls it" (feature:66, ac-verify.md:3).
4. Write one render check for every outward body (contract §9 or `shared/outward.md`). Add a "Render check" fact to feature ship.md, replies.md and review-sheet.md, and require the check in feature step 18 and pr-feedback S3.2.
5. Ship-type sheets must show what the owner decides: `base {pr_base} ({binding | default | corrected})`, the base-check result (missing in bug-res ship.md), and an X-DEP item form with its body file (bug ship.md:12, feature ship.md:14).

**Medium**
6. pr-review sheet: add a verdict body `ship/V.md` (needed for GitHub request-changes and dismissal, host-github:43), a ticket-comment file and route, "Dropped" and "Adjacent observations" slots (example:28; lenses.md:34), a multi-PR item prefix, and the B re-render line.
7. pr-feedback replies.md: make re-request host-specific (GitHub `--add-reviewer`, no body: host-github:44); mark conversation-comment threads (reply through a linked summary comment, no resolve: host-github:41-42); add an owner-question reply form; add a merge-commit message file.
8. feature go-ahead: add slots for R-DEL-06 today vs proposed, the route-L design-review summary, the frame-link request and the canonical-model choice. Align example item 6 (32) with template item 6 (21).
9. Go-ahead templates (bug, feature): state what B does and the effect of an unanswered conditional item (copy feedback-sheet.md:30). Add the item-4 default (bug-res SKILL:68). Resolve "up to 3 options" vs C = stop (bug SKILL:67, go-ahead.md:15).
10. Add `_shared/exceptions.md` (lazy). X-REPEAT, X-DEP and X-SCOPE are used but defined only out of bundle.
11. Write redaction once (contract §4a), with one placeholder format. Move the comments-capture.md:26-34 patterns there.
12. feature-dev: stop loading routes-and-slices.md at step 5 (−43 lines at S0 in most runs) and delete its duplicate route table.
13. Remove the binding-default boilerplate from the four SKILLs and from contract §8, so contract §2 is the only place.
14. Evidence IDs: add the format line to contract §4 and renumber bug-resolution's design-era IDs (SKILL:58, 83; evidence-records.md:29-31).
15. pr-review: add `assets/reader-brief.md` for the parallel review the description advertises. Add `feature-development/references/design-inventory.md`.

**Low**
16. Re-file templates as assets: feature review-brief.md, the pr-review refuter brief (finding-record.md:50-68), the bug G1.7 record.
17. Contract: move the stray bullets out of §4a (83-84); drop §10 Create and Errors in favour of the host procedures; add a "Finish" section and cite it from the four SKILLs; let which-lite live in §1.
18. Add "read when" to bug-res SKILL:67. Fix the triage.md:3 vs SKILL:61 mismatch. Mark the design and research pointers "not needed to run", and add the `$EOS_CORE/` prefix at pr-review:23.
19. feature ship.md: add the tracker condition on item 3 and the `-S<n>` suffix on the ticket comment. Name the bug-res ship sheet file (`ship/sheet.md`).
20. Delete verify.md:26-28 and the second and third copies of the Bitbucket thread-state trap.
21. Add `_shared/estimating.md` and an optional `_shared/tracker.md`. Add `next: END` to the state.yaml comment.

## 7. Other observations (not in this audit's scope, reported per R-SCOPE-03)
- bug-resolution starts the full-suite baseline before the go-ahead (SKILL:47), while feature-development forbids any test run before it (SKILL:40). Two policies for the same contract §3.
- pr-review metadata says "Use-case scan of project A ... Project B ...". The project letters are fine. The fictional ticket keys in the examples are fictional by design.

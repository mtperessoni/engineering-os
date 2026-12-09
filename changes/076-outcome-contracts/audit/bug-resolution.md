# Audit: bug-resolution playbook against the outcome-contract standard

Scope: `playbooks/bug-resolution/` (SKILL.md, 9 phase files, 5 references, 9 assets), `_shared/run-contract.md` (by section), `_shared/ac-verify.md`, `_shared/design-parity.md`, `docs/standards/playbook-authoring/efficiency.md`, and the enforcing tools under `tools/` (`run-state/checks.mjs`, `run-state/verify.mjs`, `run-state/ledger.mjs`, `hooks/guard.mjs`, `hooks/account-guard.mjs`, `playbooks/phase.mjs`). Read-only; nothing in the repository was edited.

Labels: **confirmed** = I read the line or ran the tool; **probable** = inferred.

---

## 0. Summary

- The proof machinery for reproduction and regression is the strongest part of the repo: `checks.mjs g1` plus the fidelity judge, and `verify.mjs checks`/`suite` with `checks.mjs g4`. `ledger.mjs` refuses a G1 or G4 pass the tools reject (confirmed, `ledger.mjs:21,430-460`). That should stay.
- The core does not state the outcome. SKILL.md's "Done means" is only a pointer to `assets/closing.md`, which is read at Finish (SKILL.md:56; confirmed). Nowhere at entry does SKILL.md say "every AC 100 %", "matches the design" or "no regression".
- **P-DESIGN is missing from bug-resolution** (confirmed). `design-parity.md` names only feature-development and ticket-tester (design-parity.md:3). The `design` binding is not in `eos-bindings` (SKILL.md:14) or in the P0 bindings table (p0-start.md:9-18). The only trace is one clause, "a visual defect with a linked frame adds a parity row" (p6-verify.md:11), and that row is image-by-eye (`capture`, ac-verify.md:17), not by values.
- **P-AC is enforced only for AC-1.** `checks.mjs g4` never reads `verification/ac-matrix.md` (confirmed, checks.mjs:234-268). No tool checks that every `AC-n` of the intake has a confirmed row. p6-verify.md:11 lists AC-1 and AC-r and drops the ticket's other AC-n rows, which the go-ahead template does list (go-ahead.md:30).
- **Entry load is about 9.6k words (about 15k tokens)** against a 6k-token S0 target (context-loading.md:18). On top of that comes record ceremony: evidence-ID grammar, batch-append order, snapshot lines and ceiling hand-over logic, which together are much of the text.
- Depth does not scale. "Route M only" (p3-go-ahead.md:7, SKILL.md:132) means a two-line CSS fix pays for the following: four or more dispatches, the fidelity judge, a QA hunt, a full suite "every time" (p6-verify.md:5), and 11 DoD rows plus H-1 to H-5.

---

## 1. The five pieces

| # | Piece | Present? | Where | Quality | Fix |
|---|---|---|---|---|---|
| 1 | Goal and why | Partly | SKILL.md:21: "One reported defect, from the ticket to a reviewed fix the owner ships. The order is fixed, because each phase feeds the next with evidence instead of opinion." The real "why reproduce first" is in p1-reproduce.md:5. Analysis-only outcome: p0-start.md:34 | Thin. The "why" defends a fixed order (over-prescription) and not the outcome. The analysis-only end state, a common ask (description, SKILL.md:4), is hidden in P0 (confirmed). | Open with the outcome, which has two end states: a shippable fix, or an analysis or handoff. Move p1:5's reason (a test written to confirm a suspicion tests the suspicion) into the goal. Drop "the order is fixed". |
| 2 | Done when | Pointer only | SKILL.md:56 → `assets/closing.md:31-41` (DOD-1..11), read at Finish (finish.md:5) | Poor at entry: the agent learns the bar only at the end. P-AC is present (DOD-6) but in an asset. P-DESIGN is absent from the DoD altogether (closing.md:31-42, confirmed). P-REGRESSION is split across DOD-3/4/5. | Put the three proof bars plus reproduction and outward rules as 5 to 6 checkable items in SKILL.md, each naming its check (`checks.mjs g1`, `verify.mjs`, `checks.mjs g4`, the AC-matrix check to build, the parity check to build). Keep closing.md as the report template only. |
| 3 | Hard limits with enforcer | Partly | SKILL.md:49-54 "Never" list; p0-start.md:32 "Until G2 passes"; restated in each brief's Never (investigate-brief.md:27, diagnose-brief.md:24, fix-brief.md:31) | It cites rule IDs and one check (`checks.mjs files`). The enforcer is pushed to "its rules/index.md row" (SKILL.md:49), where most rows say "advisory" (rules/index.md:15-23, confirmed). Real enforcers are not named in the core (see §1a). | One line per limit with its enforcer or "prose only". Name the real ones. Propose wiring `guard.mjs` (exists, not wired in `~/.claude/settings.json`, confirmed for that file) and a pre-G2 commit hook (owner decision, R-SAFE-01). |
| 4 | Gotchas with reason | Present, buried as mandatory steps | p1-reproduce.md:5,28,30,31; reproduction.md:8,9,41,50,61,69; p4-fix.md:13 (ignored repro folder enters the baseline); diagnosis.md:47; p5-review.md:7; ac-verify.md:23,33,41,73 | High value, often with their reason and the run that paid for them. Each is phrased as a step to execute, scattered over 6 files, and repeated (circular input appears 8 times). No Gotchas section in SKILL.md (confirmed). | Collect about 10 into a Gotchas list in the core, one line each with its reason. Phase files keep only what a gotcha cannot say. |
| 5 | Stops and what scales depth | Stops present; scaling absent | Stops: SKILL.md:58 and the Gate column (23-33); hyper stops p3-go-ahead.md:8. Scaling: none. "Route M only" p3:7, SKILL.md:132 | Stops are clear and few: G-PRE (conditional), G-REPRO, G-HANDOFF, G2, G5. The fidelity question (p1:33) is an extra stop that SKILL.md:58 does not list. Nothing scales the depth. | List the stops, the fidelity question included. Add a depth rule: what the risk of the change (files, layers, shared components, data) adds, such as the QA hunt, the fidelity judge and multi-repo checks. The proof bars never scale down. |

### 1a. Hard limits and their real enforcers (confirmed by reading the tool unless marked)

| Limit (SKILL.md line) | Enforcer that exists | Kind |
|---|---|---|
| No commit or tracked change before G2 (50) | None preventive. DOD-10 recheck of main checkouts at hand-back (p0-start.md:29, closing.md:40) is after the fact, and it covers main checkouts only, not the detached tree. | prose + post-hoc check |
| No push, PR or ticket comment before its answer (51) | `~/.claude/settings.json` `ask` on `git push` (confirmed; whether `ask` holds in a bypass-permissions session is probable-no). `checks.mjs outward` and `ledger.mjs validate` fail a `side_effect` with no `answer` (ledger.mjs:845), but only after the fact. rules/index.md:19 "partial". | partial |
| Never transition, merge or deploy (51) | None found | prose only |
| Only approved files (52) | `checks.mjs files` (checks.mjs:4), run by the agent before each commit (p4-fix.md:14). No hook. | tool, agent-invoked |
| R-GIT-01 / R-OPS-01 (53) | `tools/hooks/guard.mjs` blocks stash/reset/checkout/restore/amend in a shared tree, kill by name and force push. Not wired in `~/.claude/settings.json` (confirmed for that file; probable that it is not wired anywhere). rules/index.md:20-21 "advisory". | tool exists, unwired |
| R-SAFE-01 safety nets (54) | Go-ahead item 5 (go-ahead.md:31) and hyper stop (p3:8) | prose and sheet |
| G1 pass only with a faithful red | `checks.mjs g1`; `ledger.mjs` refuses a G1 pass (ledger.mjs:451-454) | tool, blocking |
| G2 pass needs G1 or the owner's G-REPRO | `ledger.mjs` (ledger.mjs:456-459) | tool, blocking |
| G4 pass needs a clean verify block and the repro green at HEAD | `checks.mjs g4` and `ledger.mjs` refusal (ledger.mjs:430-440) | tool, blocking |
| No credential values | `ledger.mjs` refuses credential-shaped values; `checks.mjs render` | tool |
| Identity per context | `account-guard.mjs`, wired (settings.json:54, confirmed) | hook |

---

## 2. Proof bars

### P-AC: every acceptance criterion satisfied at the shipping HEAD, 100 %

- **Where stated:** ac-verify.md:16,29 (regression method; bug variant), ac-verify.md:75-76 ("Met means confirmed at the current HEAD"; manual pending), go-ahead.md:30 (item 4: each AC with its proof method), p6-verify.md:11 (AC matrix), p6-verify.md:12 (G4: "every AC row confirmed, or probable: manual check pending…"), closing.md:36 (DOD-6 "100 % confirmed… a row still probable… leaves this item not met"), ship.md:6,24 (ACs line; item 0.n manual check). All confirmed.
- **In the done criteria:** only through DOD-6 in an asset read at Finish. It is not in SKILL.md (confirmed).
- **Enforcement:**
  - AC-1 is enforced by tools: `verify.mjs checks` gives red at the base with G1's failure and N≥3 green at HEAD (verify.mjs:431,464-535). `checks.mjs g4` checks that the G1 test reads green in final.md, and `ledger.mjs` refuses G4 otherwise (confirmed).
  - The other AC-n rows: **no tool.** `g4Check` reads `G1.md` and `final.md` only (checks.mjs:234-268, confirmed). `verification/ac-matrix.md` is read only by the cockpit, the story and prune (grep, confirmed). `checks.mjs g1` checks PRE/STEP/OBS and skips `AC` kinds (checks.mjs:351 `if (!['PRE','STEP','OBS'].includes(kind)) continue`, confirmed).
- **Gaps:**
  1. p6-verify.md:11 defines the matrix as "AC-1 … AC-r rows". It omits the ticket's own `AC-n` criteria beyond the expected behaviour. go-ahead.md:30 and ac-verify.md include them (confirmed contradiction). An executor following p6 can ship with AC-2..n unproved, and no tool notices (probable).
  2. There is no tool check that each intake `AC-n` has a row and that every row is `confirmed` at the final-HEAD SHA. **Fix:** extend `checks.mjs g4` (or add `checks.mjs ac`) to read the intake Items `AC-*` against `ac-matrix.md` rows: status confirmed, or `probable: manual check pending` listed on the ship sheet. `ledger.mjs` already refuses G4 on g4 problems.
  3. G4 passes with `probable: manual check pending` rows (p6:12, ac-verify.md:76), and DOD-6 then fails at Finish. That is honest, but the matrix's row count against the intake is never checked.
  4. Ticket ACs that change between G2 and ship: p7-ship.md:5 rereads the ticket (prose only).
  5. `repro_open` lets G4 pass with AC-1 probable (p6:5, ledger.mjs:437). That is a sanctioned escape and stays visible on the ship sheet. Keep it, but count it in the AC total.

### P-DESIGN: the built UI matches the design source by values and structure

- **Where stated (bug-resolution):** p6-verify.md:11, "a visual defect with a linked frame adds a parity row"; reproduction.md:25, the "Visual regression after a known change" row asserts "parity with the parent or the linked frame"; p0-start.md:28, intake keeps "design links". ac-verify.md:17,65,72 (`capture` method, `AC-p` "only when a frame is linked"). All confirmed.
- **In the done criteria:** **no.** There is no DOD row (closing.md:31-42), no G4 clause (p6:12), and no acceptance item in fix-brief.md:21-25 (confirmed).
- **Enforcement:** **none.** No tool under `tools/` measures parity for a run. The `parity` matches in tools are the cockpit's own layout check and feature-development/ticket-tester tests (grep, confirmed). `design-parity.md` §3 (getComputedStyle with a 1 px tolerance) is never read by bug-resolution: its "Read when" lists only feature-development and ticket-tester (design-parity.md:3), and run-contract §9 does not list it (run-contract.md:123-142). All confirmed.
- **Gaps:**
  1. **There is no `design` binding** in `eos-bindings` (SKILL.md:14) or in the P0 table. No subagent holds a design connector. R-AGT-03 says only a `general-purpose` dispatch can use a connector (rules/index.md:57). The design source therefore cannot be read by values in this playbook (confirmed).
  2. **Compared by eye only.** `capture` is "a screenshot … compared side by side with a frame" (ac-verify.md:17). This is exactly the failure EFF-35 paid for: an icon colour, an inner radius and a subtitle size were missed (efficiency.md:36).
  3. **A visual bug with no linked frame** (the description's own "esse último PR quebrou os estilos", SKILL.md:4): only reproduction.md:25 covers it, through parity with the parent commit, and it does not say how that is compared. The G1 method "render diff" (evidence-records.md:9) is undefined anywhere (confirmed). A render diff that is not a runnable test may also leave `verify.mjs`'s regression row with no test file. `g4Check` then returns "no test file name in G1.md" as a note, not a problem (checks.mjs:249), so AC-1 could pass with nothing rerun (probable).
  4. **A design tool other than Figma:** design-parity.md:8 names `get_design_context` "or the connector's equivalent", and §1 "No connector, only an export" falls back to image comparison and says so. bug-resolution inherits none of this.
  5. **No design link and no parent** (a visual bug that was always there): there is no route. It should be an owner question at G-PRE or G2 that names the reference (a design-system token set, a sibling screen, the owner's words), never a silent skip.
  6. **States:** design-parity.md:9 asks for each state the frame draws, and ac-verify.md:73 says a transient state must be held. bug-resolution names neither for visual fixes.
  7. **Shared or system components:** a CSS fix in a shared style has callers outside the flow. The callers-first rule (p3:6) covers it only as "risks", with no visual check of the other screens.
  8. **Back-end-only bug:** P-DESIGN is N/A. The core should say so in one line, so the run does not invent a parity row.
- **Fix:** add `design` to the bindings. Make P-DESIGN a Done-when item whenever the symptom or the diff is visible in the UI. Read design-parity.md on demand: the diagnosis subagent, or a general-purpose dispatch with the connector, writes the value rows for the touched elements and states. The verification measures them (§3). With no source, the comparison is against the parent commit by values (getComputedStyle at both SHAs), or the reference the owner named. Give "render diff" a definition, or replace it with "parity spec" (a runnable test). Longer term: a `checks.mjs parity` that reads the design-results table (expected | measured | verdict) and refuses G4 on an unsettled difference.

### P-REGRESSION: no new bug or regression

- **Where stated:** p4-fix.md:14 (red before the first edit, green at HEAD), p4-fix.md:15 (related checks), p6-verify.md:8-12, reproduction.md:71-73 (N), evidence-records.md:55-74, ac-verify.md:21-29,51, closing.md:33-35 (DOD-3/4/5), p5-review.md:5-10. All confirmed.
- **In the done criteria:** DOD-3, DOD-4 and DOD-5 in closing.md. G4 in p6:12. Not in SKILL.md.
- **Enforcement (confirmed, all files exist):**
  - Red at the base, then green N/N: `verify.mjs checks` (verify.mjs:429-535; `--runs` ≥3 refused otherwise, :431/:804; red at the base must match G1's failure, :534-535). `checks.mjs g4` and `ledger.mjs` refuse G4.
  - Related tests, lint, types, build: `verify.mjs checks` rows. Each failure is compared against the `baseline` line.
  - Full suite at the shipping HEAD against the baseline: `verify.mjs suite` (MUST_RUN, verify.mjs:30,750). It refuses while a process is up (:607) and refuses a stale HEAD (:753-754).
  - Independent review: R-REV-01 (advisory, rules/index.md:40), `eos-reviewer`, `review` ledger kind (ledger.mjs:60). **No tool** checks that the review read the HEAD that ships. The "Last review round read" line sits outside the verify markers (evidence-records.md:59; ac-verify.md:58), and `blockProblems` does not read it (verify.mjs:735-757).
  - Touched-flow e2e: the QA layer is dispatched by the main thread (p6:5), plus AC-r rows. No tool checks either.
- **Gaps:**
  1. **Review HEAD is not tool-checked.** DOD-4 and G4 depend on the agent's honesty. Fix: `checks.mjs g4` reads the last `review` line's SHA, checks that `git diff <that>..HEAD` is tests-only, and confirms no open Critical or High.
  2. **Lint, types and related tests can be `not run`** when unbound, and G4 still passes as "a default the ship sheet shows" (verify.mjs:459; evidence-records.md:74). That is acceptable when visible, but it should be listed in Done-when as "not run = an owner-visible default, never silent".
  3. **Full suite skippable** by `full_suite: kind: none` (verify.mjs:105,750). This is a project choice, shown on the ship sheet (ship.md:9). Keep it.
  4. **Flaky or intermittent bug:** N = max(3, k), where k is the red count at the base (reproduction.md:73, verify.mjs:470). For a bug red 1 of 5 at the base, 3 greens at HEAD prove little (probable, statistical). Fix: N scales with the base rate, so that if the bug were still there a red would be expected at least once (about 3/p runs). Alternatively, the test forces the race deterministically.
  5. **Flaky e2e in the touched flows or the suite:** ac-verify.md:51 sends an intermittent item back to the fix, and reproduction.md:73 says "one failure is a failed rerun". A pre-existing flaky test that fails at HEAD and passes on the base rerun reads as "new" and goes to the fix subagent's classification, which is prose only (p6:5; probable). Fix: the base rerun repeats k times before calling a failure new, and records flakiness as baseline.
  6. **Back-end-only bug:** the QA layer assumes a dev server and a browser (p6:5, ac-verify.md:37). For an API or worker bug the touched-flow proof should be the scripted API e2e (reproduction.md:22), and the core does not say so (probable gap).
  7. **Touched-flow e2e has no unbound path:** "none bound: not run: no UI runner bound" (p6:9). It is visible on the ship sheet but is not a regression proof. The owner should see "touched flows unproved" in the Safe to ship line.

---

## 3. Procedural content: keep / move-to-tool / become-gotcha / delete

Conservative: anything that protects safety, outward actions or the proof bars stays.

| # | Content | file:line | Verdict | Reason |
|---|---|---|---|---|
| 1 | Fixed phase order and "Read on entry" column | SKILL.md:21-33 | Keep (trim) | The phase table drives `phase.mjs` and cockpit lanes (split-skills.test.mjs:1, efficiency.md:66). Drop "The order is fixed". |
| 2 | Evidence-ID grammar, worktree evidence lines | SKILL.md:43 | Move to tool | `ledger.mjs` already validates IDs. The 200-word paragraph is record ceremony. |
| 3 | Run records (§4b) pointer | SKILL.md:47 | Delete from core | It is already in the contract that P0 loads. |
| 4 | Never list | SKILL.md:49-54 | Keep | Safety and outward. Rewrite as limit → enforcer. |
| 5 | S0..Finish numbered step lines | SKILL.md:60-117 | Keep (compact) | Needed for cockpit lanes and tests. Make them one-word names, no prose. |
| 6 | Owner messages, progress line | SKILL.md:119-125 | Delete from core | They restate R-PROG-01 and the contract. |
| 7 | Exits: no repro, other team, contract/data-model, security, scope | SKILL.md:127-134 | Keep | Security is safety. Contract/data-model is the L route. Move to Stops and Gotchas. |
| 8 | Read contract by section, schedule per step | p0-start.md:24 | Move to tool | `phase.mjs` already prints the sections. |
| 9 | Intake Items table (PRE/STEP/OBS/AC/ATT) | p0-start.md:28 | Keep | `checks.mjs g1` reads it. It is the oracle for P-AC and fidelity. |
| 10 | Attachments opened before scope | p0-start.md:28 | Become gotcha | "Ticket captures often hold the symptom; read each or say why not." |
| 11 | Main-checkout read-only footing and recheck | p0-start.md:29; repeated p1:34, p2:13, finish.md:5, repro-sheet.md:14, handoff-sheet, closing.md:40 | Keep once, move recheck to tool | It protects R-GIT-01 and DOD-10. `ledger.mjs validate` could run it at each hand-back gate. |
| 12 | "Four dispatches allowed", 300 lines / 2 repos research trigger | p0-start.md:32 | Delete | A topology cap. Ceiling successors already break "four". |
| 13 | Pre-flight identity order and numbered question rules | p1-reproduce.md:11 (≈900 words in one line) | Keep as gotcha + reference | Paid-for lessons (EFF-14): a missing credential cannot be defaulted, and a wrong role is the commonest false "cannot reproduce". Cut the answer grammar ("at most 5 items", the A/B/C layout) to sheets.md. |
| 14 | Readiness probe before dispatch | p1:11, ac-verify.md:36 | Keep | It prevents mid-run surprises (EFF-14). |
| 15 | `checks.mjs brief` on the investigation brief | p1:16 | Keep | A tool. It keeps the suspected cause out of the reproducer. |
| 16 | Ceiling/return handling bullets (attempt lines, second ceiling) | p1:18-23; p2:7; p4:9 | Move to tool / contract | The same handling appears three times. A `ledger.mjs` "next dispatch" helper or contract §4b already covers it. |
| 17 | Batch-append order of subagent lines "in order of file times" | p1:22 | Move to tool | `ledger.mjs append --batch @file` can order them itself. |
| 18 | Forced condition only for a PRE item | p1:28; reproduction.md:41 | Become gotcha (tool already enforces) | `checks.mjs g1` refuses it (checks.mjs:385-389). |
| 19 | Red for the reported reason, not a selector or timeout | p1:30; reproduction.md:58-60; fidelity-judge-brief.md:18; evidence-records.md:35; ac-verify.md:25 | Become gotcha, keep judge | This protects P-REGRESSION. State it once. The judge and `verify.mjs --failure` enforce it. |
| 20 | Independent input / circular reproduction | p1:31; reproduction.md:50; diagnosis.md:12,49; evidence-records.md:11; go-ahead.md:11; fidelity-judge-brief.md:18; handoff-sheet | Become gotcha | One line with its reason. It is now repeated 8 times. |
| 21 | Fidelity judge and owner fidelity question | p1:33 | Keep | P-AC fidelity to the ticket. Enforced by `checks.mjs g1`. |
| 22 | Attempt ceiling 5 attempts / 15 min, explore first | reproduction.md:62-63; p1:25 | Become gotcha | Lesson EFF-26: writing specs blind. Keep the reason and soften the fixed count to a default. |
| 23 | Before "not reproduced", confirm defaults | reproduction.md:69 | Become gotcha | "A guessed role is the commonest false cannot-reproduce." |
| 24 | Rejected credential vs broken test | reproduction.md:61 | Become gotcha | A paid-for lesson. Stop at the first rejection. |
| 25 | Saved-login-only identity procedure | reproduction.md:79-84 | Keep in reference | Secrets handling (safety). |
| 26 | Diagnosis file template, round table | diagnosis.md:9-30 | Delete template, keep rules | A fill-in template. Keep "≥2 candidates that fit the red test", "a check must discriminate", "never 'ruled out' with an open candidate", "two stalled rounds stop". |
| 27 | Bisect at most 3 steps | diagnosis.md:55 | Become gotcha (no fixed cap) | Over-prescription. The budget bounds it. |
| 28 | Handoff note content | diagnosis.md:61-68 | Keep | It is what the receiving team needs. Short. |
| 29 | Go-ahead template with answer grammar | assets/go-ahead.md:25-37 | Keep (trim) | The highest-leverage human checkpoint. Drop the "Default {letter}" grammar duplication with sheets.md. |
| 30 | Callers before risks | p3-go-ahead.md:6 | Keep | It protects P-REGRESSION, and the owner should not have to ask. |
| 31 | Hyper stop list | p3-go-ahead.md:8 | Keep | Safety and outward under autonomy. |
| 32 | Example go-ahead (1,283 words) | references/example-go-ahead.md | Keep on demand | Read only when unclear. It costs nothing at entry. |
| 33 | Fix-branch base tree: clear ignored repro files so they don't enter the baseline | p4-fix.md:13 | Become gotcha | A paid-for lesson: an ignored `repro` folder hides from `--porcelain`. |
| 34 | Regression red before the first edit, G1 holds when unchanged and same base SHA | p4-fix.md:14 | Keep (P-REGRESSION) | `verify.mjs` reruns the red anyway. Shorten. |
| 35 | `side_effect` line in the same shell call as the commit | p4-fix.md:14; fix-brief.md:19 | Move to tool | A post-commit hook or `ledger.mjs` could derive commits from git (R-ART-02: tools derive facts). |
| 36 | Review rules: wait, warm stack, Lows stop, changed regression test | p5-review.md:6-10 | Keep "recheck serious" and "changed test"; warm stack → gotcha; "Lows stop" → keep | It protects the review bar. The warm stack is a time lesson (EFF-26). |
| 37 | p6 mega-paragraph: QA brief fields, dev-server choreography, suite ordering | p6-verify.md:5 (≈700 words, one line) | Move to tool / reference | `verify.mjs suite` already refuses while processes are up. Keep in the core only "full suite once at the shipping HEAD, nothing beside it" (EFF-09). |
| 38 | Final verification items | p6-verify.md:8-11 | Keep | P-AC and P-REGRESSION. Fix the AC list (§2). |
| 39 | Data rule: intercept only screen handling, the server row is never intercepted | p6-verify.md:11 | Become gotcha | It protects AC honesty. |
| 40 | G4 pass condition | p6-verify.md:12 | Keep | The proof bar. Add the AC-matrix and review-HEAD checks to the tool. |
| 41 | Ship sheet: verdict first, re-read ticket, outward each on its answer | p7-ship.md:5-7; ship.md | Keep | Outward actions (R-OUT-01) and EFF-31. |
| 42 | Never transition, merge or deploy; watch the PR | p7-ship.md:6 | Keep | Outward. |
| 43 | Finish: no leftovers in kept tree, close state | finish.md:6-7 | Keep (short) | R-OPS-01 and hygiene. `ledger.mjs validate` enforces the close. |
| 44 | Messages: snapshot gate line before printing | messages.md:7 | Move to tool | `ledger.mjs append --check` already stamps it. |
| 45 | Brief Never lists restating rules | investigate-brief.md:27; diagnose-brief.md:24; fix-brief.md:31 | Keep | A subagent may not load the rules. These protect safety and outward. They could become one shared `briefs/never.md` include. |
| 46 | Brief ledger-line instructions | investigate-brief.md:17; fix-brief.md:19 | Move to tool | `ledger.mjs` checks the shape. One line in a shared include. |
| 47 | Closing DoD table DOD-1..11 + H-1..5 | closing.md:29-44 | Keep, but source from SKILL.md Done-when | Single source (R-SSOT-01). |
| 48 | eos-origin history in metadata | SKILL.md:11 | Delete or move to changelog | It is read at every load, and stale: "no full suite for a small fix" contradicts p6:5. |
| 49 | Stray `debug.log` files (git-ignored Chrome logs) | bug-resolution/debug.log, references/debug.log, assets/debug.log | Delete locally | Ignored by .gitignore:5 (confirmed). Noise in the skill folder. |

---

## 4. Contradictions and duplications

**Contradictions (confirmed unless marked):**
1. SKILL.md:35, "nothing skips [a human gate], except under hyper mode", conflicts with p7-ship.md:5 / ship.md:39: a push and PR asked for at the go-ahead runs at G5 as a status (sheets.md §5a). That is a second skip.
2. p0-start.md:30, "steps 7 to 15 run without asking (the pre-flight question of step 8 excepted)", conflicts with p1-reproduce.md:33 (fidelity question "asked at once, hyper too") and p1:19 (a new G-PRE item mid-P1). Neither is listed as an exception.
3. run-contract.md:117 §8, "Before the go-ahead, never stop to ask", conflicts with the pre-flight question (p1:11). The override is stated only in the playbook ("deliberately overrides").
4. p6-verify.md:11 builds the AC matrix from AC-1 plus AC-r, while go-ahead.md:30 and ac-verify.md:5,29 include the ticket's own AC-n rows.
5. SKILL.md:72 says the subagent "reads `references/reproduction.md` at step 9", while investigate-brief.md:8-11 lists it under "Read … now".
6. Step numbering against order: step 7 (context map) runs in the subagent dispatched after step 8's G-PRE (p1:9,16). The numbers do not follow execution.
7. SKILL.md:11 (eos-origin) says "no full suite for a small fix"; p6-verify.md:5 says "The full suite runs every time".
8. p0-start.md:32 says "Four dispatches are allowed" before G2, while p1:20 and run-contract.md:96 ceiling successors add more, "however many hand-overs".
9. Stale pointers: go-ahead.md:3 says "(SKILL.md step 15)" for the hyper text, which lives in p3-go-ahead.md:8. reproduction.md:62 says "SKILL.md step 8", which is in p1-reproduce.md:11.
10. SKILL.md:41, "Rules are cited by ID, never restated", against the three briefs that restate R-GIT-01 and R-OPS-01 verbs (fix-brief.md:31). This is justified for subagents, but the core claim is false.
11. rules/index.md:20 marks R-GIT-01 "advisory", yet `tools/hooks/guard.mjs` implements it. The hook exists but is unwired (confirmed for `~/.claude/settings.json`), so the index under-states it, or the hook is dead.

**Duplications (confirmed):**
- Circular or independent input: 8 places (§3 row 20).
- Red for the reported reason: 5 places (§3 row 19).
- Main-checkout recheck: 6 places (§3 row 11).
- The 60-call ceiling: investigate-brief.md:29, diagnose-brief.md:26, fix-brief.md:33, run-contract.md:96, R-AGT-02.
- Ceiling or return handling: p1:18-23, p2:7, p4:9.
- Never lists: SKILL.md:49-54, p0:32, three briefs.
- Identity order: p1:11 and reproduction.md:79-84.
- Forced condition only for PRE: p1:28, reproduction.md:41, evidence-records.md:11 (also enforced by checks.mjs g1).
- Tree cleanup with `status --porcelain --ignored`: p1:34, p2:13, p4:13, finish.md:6.
- Estimate and `stop_at_min` restated in p3:7, go-ahead.md:37, run-contract.md:107-109.

---

## 5. Words read at entry

Measured with `wc -w` and `node tools/playbooks/phase.mjs bug-resolution <phase> | wc -w` (confirmed):

| Load | Words | ≈ tokens (bytes/4) |
|---|---|---|
| SKILL.md (auto-loaded) | 1,923 | 3,200 |
| P0 entry (`phase.mjs P0`: p0-start + run-contract intro, §1, §2, §4, §4b, §6, Before first sheet, §8, §9 + estimating.md) | 7,668 | 11,900 |
| **Before real work (S0)** | **9,591** | **≈15,100** (target ≤6,000, context-loading.md:18) |
| Main thread, all phases' entry reads (P0..Finish) + SKILL.md | 28,339 | ≈44,000 |
| Reproducer subagent (brief 959 + p1 2,720 + reproduction 2,363 + knowledge 183 + evidence-records 1,161 + workspace 3,201 + browser-testing 2,393) | ≈13,000 | ≈20,000 (probable; it reads by step) |
| Whole playbook folder (md) | 23,800 | n/a |

**After the rewrite (probable estimate):**
- SKILL.md core contract about 600 words plus a compact step index about 150 words, so about 750.
- A slimmed S0 needs only run-contract §1 resolve and §4 create, with the §4b ceremony moved into `ledger.mjs` help: about 1,000 to 1,500 words.
- **S0 total about 2,000 to 2,300 words (about 3,000 to 3,500 tokens), down from 9,591 words (roughly −75 %).**
- Main-thread phase reads drop to about 12k to 15k words: one gotcha list instead of 8 restatements, the p6 choreography moved to tools, and templates without answer grammar.
- None of this removes a proof-bar check. The tools carry them.

Constraint: `tools/playbooks/bug-resolution-skill.test.mjs` (45 tests) pins phrases in SKILL.md and the phase files, and `split-skills.test.mjs` and `budget.test.mjs` need the `## S0` / `## P<n>` headings and numbered step lines (efficiency.md:66). A rewrite will break text-pinning tests. Each pinned phrase is either a proof bar (keep, retest) or path detail (retire the test). This is an owner decision (confirmed that the tests exist; the per-test split is probable).

---

## 6. Draft core contract for the rewritten SKILL.md (about 630 words, excluding the step index)

```markdown
# bug-resolution

## Goal
Turn one reported defect into a reviewed fix the owner can ship, or, when asked only to analyse or when another team owns the cause, into a diagnosis the owner can act on. Reproduce before you diagnose: a test that fails at the base for the reported reason turns every later claim into a check and becomes the regression test; a test written to confirm a suspected cause tests the suspicion, not the symptom.

## Done when (each leaves its evidence in the run; G-DOD reads them)
1. **Reproduction**: a test red at `origin/<pr_base>` on the ticket's expected behaviour with the ticket's actual value, performing every quoted PRE/STEP/OBS item, confirmed by an independent reader: `checks.mjs g1` (the ledger refuses G1 otherwise). Or the owner's answer on the reproduction sheet.
2. **Cause and attribution**, each labelled confirmed or probable with its evidence, approved at the go-ahead or handoff sheet.
3. **P-AC**: every acceptance item of the ticket (AC-1, the expected behaviour, and each AC-n) has a row in `verification/ac-matrix.md`, confirmed at the shipping HEAD by a test, an e2e or the owner's recorded check; a row left probable is named on the ship sheet and leaves done unmet.
4. **P-DESIGN**, when the symptom or the diff shows in the UI: the touched elements and states match the design source (`design` binding: Figma or the project's tool) by values (spacing, size, colour, radius, type) and structure, per `shared/design-parity.md`. No source linked: parity by values with the parent commit, or the reference the owner names at the go-ahead. Back-end only: not applicable, said once.
5. **P-REGRESSION**: `verify.mjs checks` and `verify.mjs suite` clean at one HEAD (regression red at the base and green N/N, related tests, lint, types, build, full suite against the baseline); the touched flows proved end to end; an independent review with no open Critical or High over the diff that ships: `checks.mjs g4` (the ledger refuses G4 otherwise). A check not run is a default the ship sheet shows, never green.
6. Nothing outward without its own answer, and every main checkout unchanged.

## Hard limits
- No commit, tracked change or tracker write before the go-ahead answer. Prose; main-checkout recheck at each hand-back.
- No push, PR or ticket comment without that item's answer; never transition, merge or deploy. `ask` rule on push; `checks.mjs outward`; `ledger.mjs validate`.
- Only the approved files; no safety net without the owner's explicit yes. `checks.mjs files` before each commit; go-ahead item 5.
- No stash, reset, checkout, restore or amend in a shared tree; no kill by name. `tools/hooks/guard.mjs` (to wire); else prose.
- Identities by env-var name only; nothing secret in a record. `ledger.mjs` refuses credential-shaped values.

## Gotchas
- A red on a selector, login, timeout or the environment is a broken test, not a reproduction; a login the app rejects goes to the owner, never another attempt.
- A forced condition proves G1 only when the ticket reports it; an input copied from the ticket's own capture is circular, so the cause stays probable.
- A guessed role, tenant or record is the commonest false "cannot reproduce".
- Explore the screen live before writing the spec: blind specs cost most of past runs' time.
- A git-ignored repro folder hides from `git status --porcelain`; clear it before the baseline.
- Intercept only to prove a screen's handling, never the server you changed.
- Name every caller outside the reproduced flow before choosing a fix.

## Stops
Pre-flight (missing input only), fidelity question, reproduction sheet, handoff sheet, go-ahead, ship sheet; `--hyper` per `shared/hyper.md`. Depth follows risk (layers, shared components, data, repositories), never the proof bars. Contract or data-model change, security defect, scope growth: `shared/exceptions.md`.

## On demand
`references/reproduction.md`, `references/diagnosis.md`, `references/evidence-records.md`, `shared/ac-verify.md`, `shared/design-parity.md`, `assets/*`; the contract by section via `phase.mjs`.
```

Plus a compact step index kept below it (`## S0` … `## Finish`, one numbered word-line per step) for the cockpit lanes and `split-skills.test.mjs`.

---

## 7. Not checked

- Real run transcripts: no replay of the cost effect (EFF-29 asks for one before a rule change). Savings are estimates.
- Whether `ask` permission rules prompt in a bypass-permissions session, and whether `guard.mjs` is wired in a profile other than `~/.claude/settings.json` (the Orca profile settings has no hook matches; confirmed only for these two files).
- The full text of `shared/sheets.md`, `workspace.md`, `outward.md`, `qa.md`, `hyper.md`, `dod.md` and `review-brief.md`. They were counted and not audited line by line.
- `bug-resolution-skill.test.mjs`, test by test: which pinned phrases are proof bars and which are path detail.
- Whether the render-diff / no-test-file path in `g4Check` passes G4 in practice (probable, from checks.mjs:249).

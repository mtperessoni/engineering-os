# Plan 085: lean skills, fewer rules, faster runs

Status: delivered 2026-12-11 on the owner's request to implement every slice in automatic mode, except S9 (the field read waits for the `eos-085` cohort) and the owner-reserved decisions D1, D3a and D7 (see the Log). Size L ([R-DEL-05]): a step 0 and twelve slices across `rules/`, `playbooks/`, `docs/` and `tools/`.

**Reviews so far.** Every finding was taken into this version.

| Review | Findings |
|---|---|
| Design review 1 | 13 (5 High) |
| Design review 2, through the lens of lightness | 11 (2 High) |

**Request** (Portuguese, translated):
- "Create a plan to fix every point you raised, as a senior AI architect and a senior AI engineer. Remove everything rigid, the rules that are too strict, and the accumulation of rules. Light skills, really functional and efficient, fewer tokens, better results."
- Then: "Do the PRDs make the skills more rigid? We want skills that define the final goal and what cannot be done, and let the model take care of the rest. We do not want to make many things or rules rigid."

## The target shape

A playbook is a contract, plus know-how read on demand. [sketch-bug-resolution.md](sketch-bug-resolution.md) is today's heaviest playbook in this shape: 46 lines, every outcome it requires kept.

The shape is the one `docs/standards/playbook-authoring/outcome-contract.md` §1 now states (updated 2026-12-11 from the research refresh, [research.md](research.md)):

| Part | What it holds | Default size |
|---|---|---|
| Description | What it produces, when to use it, when not (the nearest neighbour) | one paragraph |
| Goal and why | Where the run arrives, and why | 2 sentences |
| Done when | The outcomes the run proves, and the evidence each leaves | about 5 items |
| Hard limits | What must not happen beyond the always-loaded rules, each with its reason and mechanism | a few lines |
| Gotchas | Traps a capable model still falls into: what, why, what works, and an origin tag `(plan 061)` | about 8 |
| Stops | Where the owner decides | about 2 |
| Know-how | One line per reference, each with its condition ("read X when …") | one line each |
| Example | One worked example of the hardest judgment | optional |

- **No phase files; no step list unless the order validates.** The order, the subagent split, what to read and how to word sheets are the model's call. A short ordered checklist is allowed only where the order itself carries a validation (vendor guidance, research B4). A know-how reference may give a default; it never prescribes.
- **`SKILL.md` well under about 5,000 tokens,** because after a compaction the harness re-attaches only the first 5,000 tokens of each skill. Gotchas and know-how conditions stay in `SKILL.md`.
- **The skill's success measure lives in `evals/<name>/README.md`**, never in run text: what success means, the targets, and the cases and field metrics that read them.
- **Frontmatter: `name` and `description` carry the trigger.** A `model:` or `effort:` line is added only if S6a proves it holds. Bindings come from the project file.
- **Sizes are reported targets, never a check that fails** (owner memory "light skills, no size caps").

## Why (evidence)

Measured on 2026-12-11 from three sources: project `a`'s derived run lines (closed runs started 2026-11-19 to 12-11), the plan 083 measures, and the repository. Counts are confirmed; causes are probable.

**The method, not the machine, sets most of the cost and time.**
- Bug-resolution (mean of 13 runs):
  - subagents are active 78 minutes: tests 32, model text 21, records 9;
  - the main thread waits 74 minutes for subagents.
- Feature-development (mean of 6 runs):
  - subagents are active 83 minutes, 40 of them on tests;
  - the main thread waits 91 minutes.
- Bug-resolution's median cost went from $15 to $28 on the same machine (plan 083) while its text changed daily.

**The main thread is the money** (plan 083 `measure/main-thread.md`).
- 31 of 36 priced runs ran it on Opus; Sonnet costs 46% less for the same tokens.
- 47% of its calls are records.
- The late phases, at 250k to 300k of context, hold 29% of its money.

**Rigidity is built into the structure, not only into the rule text.**
- **The PRD layer** (`docs/prd/`, 55k words, more than the playbooks themselves).
  - It holds 272 numbered rules, each with an "Implemented in" pointer to a skill step.
  - Its standard (`docs/standards/playbook-prd.md` §5) makes every change start in the PRD and reach the skill in the same commit. So every behaviour becomes a named rule with a step that implements it, and every change is written twice.
  - It has already drifted: it describes bug-resolution 0.5.0 and feature-development 0.5.0, while the skills are at 0.13.0 and 0.9.0.
- **Numbered steps.** The cockpit draws a run's lanes from the skill's numbered steps (`tools/cockpit/sources/core.mjs`). `split-skills.test.mjs` pins each step number to its lane, and evidence IDs (`E-S8-…`) and sheet items carry step numbers too.
- **Tests on wording.** Text tests pin wording: the two main skills' tests hold 83 and 103 assertions.
- **A policy encoded as a test.** `no-size-skip.test.mjs` fails any text that scales a check with the change.
- **Refusals beyond proof.** `ledger.mjs` and `checks.mjs` refuse much more than the ship-gate proof. They refuse:
  - a G1 pass while `checks.mjs g1` fails;
  - a brief that names a cause;
  - a brief file that is missing;
  - an answer whose words are in no owner turn;
  - a learning line;
  - a failed gate with no summary;
  - a placeholder in a body;
  - `checks.mjs files` and `outward` failures.
- **Heavy frontmatter.** `check.mjs` requires `eos-origin`, `eos-version`, `eos-maturity`, `eos-review-by` and `eos-bindings` in every skill's frontmatter.
- **Prescriptive phase files.** The rigidity lives mostly in the phase files: bug-resolution's references hold about 14k words of gate lines and steps.

**Accretion in the text.**
- 30 always-loaded rules, about 2.5k tokens a session. Many are process defaults (slice size, review rounds, return length, progress cadence), not limits.
- 203 plan or EFF citations in playbook text, and 27 gate IDs.
- A whole run's phases print about 97k bytes (feature) and 142k (bug).
- A bug run makes 97 record calls in the main thread and 103 in subagents.

**Change outruns measurement.** There were 84 plans in about five weeks, and every playbook is still `draft`.

**What works and must survive** (run audit `run-audit-20261211-54d2`):
- the right cause and change in 9 of 10;
- asking instead of guessing in 10 of 10;
- the independent review;
- evidence labels;
- reproduction first, in a subagent, from the symptom only, confirmed by a second reader, with the diagnosis started fresh.

## Principles

1. **Prescribe the outcome and the limits, never the path.** Exact text only on the narrow bridge: outward actions, shared git and processes, credentials and accounts, safety nets, and tool formats a command refuses (outcome-contract §3).
2. **One home per fact.** The skill's contract is the product view. The why lives in the commit messages and in `changes/`; there is no second requirements layer and no history file.
3. **Tooling reads what runs do, never how skills are worded.** The cockpit, tests and linters read ledger events (dispatches, gates, side effects) and the frontmatter spec.
4. **Cut by class, never by size.**
   - A cut that restates, records history or is dead text goes.
   - A default a current model follows on its own goes when the eval cases hold without it.
   - A cut that would change behaviour becomes a gotcha or know-how, or stays.

   Each slice's commit message lists its cuts by class, and the review checks them.
5. **Prove by ablation, as the vendors and our evaluation standard say.**
   - The eval cases a slice touches run three trials on each of three arms: the new text, the old text, and no skill. They run on the models the playbook runs on: a Sonnet main thread and Opus subagents. Each slice reports the cost.
   - A cut with no eval case behind it is limited to restated, history and dead text.
   - The field guards are the last net.
6. **Report, do not block.** The ship-gate proof refuses. The safety refusals (outward, credential, owner words) refuse if the owner keeps them (D13). Everything else reports.
7. **Group changes and measure them.** Changes ship in releases, each tagged as a cohort; a new rule enters only with a measured gain (EFF-29).
8. **Untouched:**
   - `playbooks/_shared/review-standards.md` and the reviewer's effort;
   - the safety rules R-OUT-01, R-GIT-01, R-OPS-01, R-SAFE-01, R-ACCT-01, R-PROJ-01 and R-TEST-03, word for word;
   - the run audit and the metrics of plan 083.

## Decisions for the owner

| # | Decision | Recommendation | Slices |
|---|---|---|---|
| D1 | **Proof by risk.** This lowers a proof bar (R-PROOF-01, outcome-contract §2 and §4).<br>- Always: P-AC, the regression test (red at the base, green at HEAD), the review, and P-DESIGN where a frame is bound.<br>- Medium or high risk (logic, a contract, data, auth, a shared component, more than one repository): the full suite and the touched-flow e2e.<br>- Low risk: the related tests, lint, types and build.<br>- The plan states the rating with its reason, the review checks it against the diff, and the owner's yes settles it.<br>- A fix after the proof reruns what it can reach. | Yes | S1, S2b, S3, S4 |
| D2 | The project's CI on the PR, at the shipping SHA, counts as the full-suite proof. A local run is the fallback. | Yes | S6b |
| D3 | **The main thread on Sonnet.**<br>- a) Set Orca's default for playbook sessions at step 0. This is an owner setting; its own cohort.<br>- b) `model:` in the frontmatter, if S6a proves it holds across an owner turn and a compaction. | a now, b if proved | Step 0, S6a |
| D4 | **Owner stops.** Bug-resolution keeps two, the go-ahead and ship, plus asking at once on a blocker.<br>- The pre-flight asks only on a missing input.<br>- "No reproduction" is a go-ahead variant.<br>- Validation happens only when a choice is open.<br>- The sheets offer the PR as a standing answer by default. This changes R-OUT-01's practice, not its text.<br>- Feature-development keeps the plan and ship stops. | Yes | S3, S4a |
| D5 | **Retire the rigid defaults.**<br>- The minutes estimate for an S change.<br>- The 15-minute report.<br>- The 1.5× stop.<br>- "One subagent at a time": parallel within the project's `overrides:` width, landing with S6b. | Yes | S1, S6b |
| D6 | No fixed release window. Changes are grouped into releases, each a git tag read as a cohort. | Yes | S9 |
| D7 | The tools to retire, from S8's usage count. | After S8 | S8 |
| D8 | Keep the ship-gate proof as a refusing check, with `proof.mjs` following D1. | Keep | S2b |
| D9 | **Remove the PRD layer** (the owner's yes, 2026-12-11).<br>- `docs/prd/`, `docs/standards/playbook-prd.md` and the `tools/prd/` site are removed; git history keeps them.<br>- The "PRD first" step goes with them.<br>- The helpers `/product-html` imported from the site move into `tools/product-html/`.<br>- The `playbooks/product` skill, which writes product PRDs, stays. | Yes, approved | S2c |
| D10 | **Two tiers of rules.**<br>- About 15 rules stay always-loaded, the ones that are limits or the run's contract: R-SCOPE-01 (scaled by size), R-SCOPE-03, R-PROOF-01 (absorbing R-TEST-01 and R-TEST-02), R-EVID-01, R-ASK-01, R-OUT-01, R-GIT-01, R-OPS-01, R-OPS-03, R-SAFE-01, R-ACCT-01, R-PROJ-01, R-TEST-03, R-LANG-01, and a one-line R-OPS-02.<br>- These go to `docs/standards/working-defaults.md` (planned, read on demand): R-DEL-01, R-DEL-02, R-DEL-03, R-DEL-05, R-REV-01's round cap (the review itself stays in R-PROOF-01), R-AGT-01, R-AGT-02, R-CTX-01, R-PROG-01, R-LEARN-01.<br>- These become gotchas where their trigger is: R-TEST-05 in the e2e-kit and browser know-how; R-EDIT-01 and R-SSOT-01 in the authoring standard. | Yes | S1 |
| D11 | **Lanes from runs, not text.** The cockpit draws lanes from ledger events, not skill text. Evidence is named by outcome, not step number. No visual element is dropped. | Yes | S2b |
| D12 | **No policy or wording tests.**<br>- Delete `no-size-skip.test.mjs`.<br>- Replace the wording tests with frontmatter and eval checks.<br>- `check.mjs` requires only `name` and `description`. | Yes | S2b, S3, S4 |
| D13 | **The ledger's other refusals become reports.** This covers the G1 check, the brief and cause checks, the summary and learning checks, and placeholders. The safety refusals (outward, credential, owner words) stay refusing unless the owner says otherwise. | Yes, keep the safety three | S2b |

### Decisions as applied

On 2026-12-11 the owner said: "implement every slice in automatic mode, return everything done, commit and push". So the recommendations are applied, except where a rule reserves the item to the owner.

| Decision | As applied |
|---|---|
| D1, proof by risk | Not applied, because it lowers a proof bar and that needs the owner's explicit yes. R-PROOF-01, outcome-contract §2 and §4, `proof.mjs` and `no-size-skip.test.mjs` stay as they are. Every rewrite keeps every bar. |
| D2, CI as the full-suite proof | Applied narrowly, as an opt-in binding a project sets: `full_suite: ci:<check>[,<check>]`, naming the CI checks that run the full suite. It counts only when the PR already exists with the shipping SHA pushed (pr-feedback, a re-verification after the owner's answered push, a verify-first on an open PR), and only when each named check completed SUCCESS there. Otherwise the suite runs locally, as by default, because the push and the PR come after the proof gate and the owner's answer (R-OUT-01). It is the same suite at the same SHA, so no bar is lowered. `measure/test-time.md` found that D2 saves almost no test minutes in bug runs. |
| D3a, Orca's default model | The owner's setting. |
| D3b, `model:` in the frontmatter | Researched and recorded. Proof across an owner turn and a compaction needs an interactive session, so it is left as a gap. |
| D7, tools to retire | S8 produces the usage inventory only; the owner picks what to retire. |
| D8 | Kept. |
| D12 | Applied, but `no-size-skip.test.mjs` stays with D1. |
| D13 | Narrowed. Refusals that grade an outcome stay: proof, g1, g4, verdict, and the G2 rule of "no reproduction, no owner answer". So do the safety ones: outward, credential, owner words. Format-only refusals become reports. Amended 2026-12-11 after the static evaluation, on the owner's yes to its fixes: the brief check refuses again, since the symptom-only brief is a must-survive behaviour; a missing brief file stays a report. |
| D4, D5, D6, D9, D10, D11 | Applied as recommended. |

## Targets

Static targets are read from the repository. Field targets are read on each release's cohort against the plan 083 baseline (11-19 to 12-08), with its intervals. All of them are reported, never a check that fails.

**Static and record targets**

| Metric | Now | Target |
|---|---|---|
| Always-loaded rule text | 30 rules, about 2.5k tokens | about 15 rules, about 1.2k tokens |
| `docs/prd/` | 55k words, 272 rules | archived |
| Plan or EFF citations in runtime text | 203, many inside incident narratives | origin tags on gotchas only; no narratives |
| Wording assertions in skill tests | 186 in the two main skills | 0 |
| A run's playbook reading (transcript `playbook-read`; `phase.mjs` as proxy) | proxy: feature about 97k, bug about 142k | about half or less |
| Bug-resolution `SKILL.md` plus its phase files | 13.5k bytes plus about 14k words | about the sketch's size plus know-how read on demand |
| Run-contract core read by every run | 41k bytes | about 4k |
| Record calls per bug run | 97 + 103 | 60 or fewer |
| Refusing checks | about 10 | the ship-gate proof plus the safety three |
| Main thread on the balanced tier | 2 of 36 | 9 of 10 or more |

**Cost and time per bug-resolution run.** Each lever's saving is an estimate (probable).

| Lever | Saving |
|---|---|
| D3, Sonnet main thread | about $6 |
| Records | about $2 |
| Late phases in a fresh context | about $1.5 |
| Lighter reading | about $1 |
| D1 and D2, proof by risk and CI | about $2 and about 15 minutes |
| D5, parallel subagents | about 10 minutes |

| Metric | Now | Target |
|---|---|---|
| Bug-resolution median USD | $27.52 | $18 or less |
| Bug-resolution active minutes | 114 | 90 or fewer |
| Feature-development median USD | $36.09 | $26 or less |
| Feature-development active minutes | 145 | 110 or fewer |
| Owner turns per run (median) | bug 6, feature 3 | bug 3, feature 2 |

**Guards.** The eval cases run before each release, and the field rates are read at about 30 runs.

| Guard | Now | Reading |
|---|---|---|
| J1, right cause and change | 9/10 | no drop beyond the interval |
| First-pass acceptance | bug 69%, feature 75% | no drop beyond the interval |
| Escaped defects | 0.12 per done run | read by D1 risk class |

## Step 0 (about 20 minutes)

- D3a: the owner sets Orca's default model for playbook sessions to Sonnet.
- Tag Core `pre-085`.
- Write `measure/inventory.md`, read-only. It lists:
  - every refusal in `ledger.mjs` and `checks.mjs`, classed as proof, safety or format;
  - every reader of the run contract and of the step IDs (cockpit, `collect.mjs`, checks);
  - each wording test.

## Slices

Each slice is one delivery: its own decision sheet ([R-SCOPE-01]), one independent review ([R-REV-01]), and the full suite at its HEAD ([R-TEST-02]). Estimates are probable; sizes in a "Done when" are reported, never pass or fail.

### R1: the base

1. **S1 Rules in two tiers** (about 2 h, M).
   - D10. Each kept rule is one sentence of intent and one clause of reason.
   - R-PROOF-01 takes D1's text.
   - Retired IDs stay valid as aliases in `rules/index.md`, so the 419 files that cite rules need no rewrite.
   - **Done when:**
     - the safety rules are unchanged (diff);
     - `check.mjs` reports no unknown rule ID;
     - each moved default has a reader that names it;
     - the always-loaded size is reported.
2. **S2a The contract template** (about 2 h, M; docs).
   - `outcome-contract.md` gains the target shape:
     - §1 drops the step list;
     - §2 and §4 follow D1;
     - §5 drops origins from runtime text.
   - `playbooks/_shared/run-contract.md` splits into a core that every run reads (paths, the ledger calls, the progress line) and know-how read on its trigger.
   - The other shared files are cut by class.
   - Status (2026-12-11):
     - Done: `outcome-contract.md` §1, §5, §6 and Sources, from the research; the rest of the authoring standard reconciled in dc89a21; `run-contract.md` cut from 41,195 to 16,449 bytes, its records and setup know-how in `run-records.md` and `run-setup.md`.
   - **Done when:**
     - the template is in the standard;
     - the commit lists each cut by class;
     - the core's size is reported.
3. **S2b Tools read runs, not text** (about 2 h, M; code).
   - The cockpit's lanes come from ledger events, and evidence is named by outcome (D11).
   - D13's refusals become reports.
   - `proof.mjs` and `verify.mjs` follow D1 and D8.
   - `ledger.mjs`, `checks.mjs` and `verify.mjs` print their formats with `--help`.
   - D12: delete `no-size-skip.test.mjs`; `check.mjs` requires only `name` and `description`; `split-skills.test.mjs` goes or pins only ledger-event lanes.
   - **Done when:**
     - each change has a unit test red at its base;
     - the ship gate refuses an unmet bar per risk class in a test;
     - the cockpit's tests are green with every lane drawn.
4. **S2c Retire the PRD layer** (about 45 minutes, S; D9). Done 2026-12-11; review 1/5, no Critical or High, the Mediums and Lows fixed.
   - `git rm` the PRD folder, its standard and the site builder; move the builder's helpers that `/product-html` uses.
   - Fix the breaks and dead links of [prd-removal-analysis.md](prd-removal-analysis.md); move its runtime items and metric items to their homes.
   - Each skill's `eos-origin` goes; its history is already in `changes/`.
   - Any PRD open question still live moves to the plan that takes it up.
   - **Done when:** no file outside `changes/` and `docs/decisions/` names the removed PRD folder, and `check.mjs` is clean.
5. **S5 Records diet** (about 2 h, M; code).
   - Build a table of every record write with its consumer, and whether a transcript holds the same fact.
   - A record with no consumer, or one a transcript holds, goes. Each cut says where the fact lives.
   - The ledger keeps gates, answers, side effects, deviations and evidence IDs, in one batched call per step.
   - **Done when:**
     - each changed tool has a unit test red at its base;
     - the cockpit's tests are green;
     - the cohort's record calls are read from its derived lines.

### R2: the two main playbooks, each in its own session

6. **S3 feature-development to the target shape** (about 2 h, M).
   - `references/steps.md` and the step list go.
   - What holds behaviour becomes gotchas or know-how.
   - The wording tests become frontmatter and eval checks.
   - QA's spec writing may start beside the review when the risk rating calls for e2e.
   - Two outcome cases are added where the evals lack them: plan scope against the ticket, and ship verdict honesty.
   - **Done when:** the cases of `evals/feature-development/` pass at k=3 on the three arms of principle 5, and the cuts are listed by class.
7. **S4a bug-resolution: contract and reproduction** (about 2 h, M).
   - Start from [sketch-bug-resolution.md](sketch-bug-resolution.md).
   - `references/phases/*` go. `reproduction.md` and `diagnosis.md` stay as know-how, cut by class.
   - D4's stops.
8. **S4b bug-resolution: fix to finish** (about 2 h, M).
   - The fix, review, proof, ship and finish know-how is cut by class.
   - Two outcome cases are added, since today's evals cover only reproduction: fix scope with its regression test, and the ship verdict's honesty.
   - **Done when (S4a and S4b):** the cases of `evals/bug-resolution/` pass at k=3 on the three arms of principle 5, and the cuts are listed by class.

### R3: execution

9. **S6a Model and context** (about 1.5 h, M).
   - D3b: prove or refute frontmatter `model:`.
   - Plan 083's late-phase lever: ship and finish run from a fresh context.
   - Diagnose the bug test-time growth from 13 to 34 minutes.
   - **Done when:**
     - the `model:` answer is recorded with its evidence;
     - the handoff has a test;
     - `measure/test-time.md` ranks the causes.
10. **S6b CI proof and parallel subagents** (about 1.5 h, M; code).
    - D2: a `full_suite: ci` binding read through the host adapter.
    - D5: parallel subagents within `overrides:`.
    - **Done when:** both have unit tests with fakes.

### R4: the other playbooks

11. **S7a** pr-review, pr-feedback, ticket-tester, start-work.
12. **S7b** e2e-kit, product, product-ticket, product-html.
13. **S7c** doc-audit, run-audit, alert-resolution, housekeeping, cron.
    - About 2 h each.
    - **Done when:** the target shape is met; the cuts are listed by class; the eval cases pass at k=3 on the three arms where they exist.

### Any time

14. **S8 Tool usage** (about 45 minutes).
    - One pass over 30 days of transcripts counts the calls to each script under `tools/`.
    - The owner picks what to retire (D7), and `tools/prd/` is a candidate.
15. **S9 The field read.** The audit of each release's cohort fills the Targets table.

**Order and total.**

| Step | Contents |
|---|---|
| R0 | Step 0 |
| R1 | S1, S2a, S2b, S2c, S5 |
| R2 | S3, S4a, S4b |
| R3 | S6a, S6b (can run as two executors in their own worktrees) |
| R4 | S7a, S7b, S7c |
| Any time | S8, S9 |

About 25 h over about 14 sessions.

## Done when

1. The always-loaded rules hold limits and the run's contract only, with the safety rules unchanged. `docs/prd/` is archived. No runtime text cites a plan or EFF number.
2. Every playbook has the target shape, with its cuts listed by class. Every playbook with eval cases passes them at k=3 on the three arms of principle 5, including the new fix and ship cases.
3. The tools changed for D1, D2, D8, D11, D12, D13 and the records diet each have a unit test red at its base. The full suite is green at each release's HEAD.
4. The audits of the release cohorts fill the Targets table, with no guard dropped beyond its interval.

## Out of scope

- The review's standards and effort.
- The proof bars beyond D1 and D2.
- The safety rules of principle 8.
- The cockpit's screens beyond the lane source.
- The Vault's layout and plan 083's metrics.
- Project repositories' own rules.

## Risks

| Risk | Guard |
|---|---|
| A cut removes behaviour a run needed | Cuts listed by class and reviewed; eval cases at k=3 on three arms (new, old, no skill), with new fix and ship cases; an unevaluated cut is limited to restated, history and dead text; the field guards |
| The model takes a worse path without steps | The must-survive list in the contract (a second reader confirms the reproduction; the symptom only in the brief; noisy loops in a subagent; a fresh diagnosis); gotchas; know-how one read away |
| D1 lets a regression ship | The regression test is always required; the rating is checked by the review and answered by the owner; escaped defects are read by risk class |
| Ad-hoc sessions lose a moved default | The token-saving default (R-OPS-02) stays always-loaded; the rest are named where their trigger is |
| Effects blur across levers | Releases as tagged cohorts; rates read at about 30 runs |
| Other sessions edit the same files | ListAgents before each slice; exact-string edits; commits by path |

## Log

- 2026-12-11: v1 drafted from this session's analysis.
- 2026-12-11: design review 1, 13 findings, all applied:
  - safety rules kept word for word;
  - D1 made explicit, with `proof.mjs`;
  - ablation trials;
  - releases as cohorts, with D3a first;
  - the late-phase lever and the test-time diagnosis;
  - S5 before the rewrites;
  - `overrides:` reused;
  - reading measured from transcripts;
  - the record baseline sourced;
  - lever estimates;
  - S2, S4 and S7 split;
  - counts as defaults.
- 2026-12-11: v2 on the owner's direction:
  - the target shape;
  - D9, retire the PRD layer;
  - D10, two tiers of rules;
  - D11, lanes from runs, not text;
  - D12, no policy or wording tests.
- 2026-12-11: design review 2, through the lens of lightness, 11 findings, all applied:
  - D13, every non-safety refusal becomes a report;
  - new fix and ship eval cases, at k=2 per arm;
  - the regression test always required under D1;
  - sizes out of every "Done when";
  - D10's rule list made explicit, with R-OPS-02, R-LANG-01 and R-OPS-03 kept;
  - `HISTORY.md`, the cuts tables, the weekly window and one-in-one-out dropped;
  - the cockpit reads ledger events;
  - phase files deleted, not trimmed;
  - the must-survive behaviours named;
  - frontmatter reduced to the spec;
  - the inventories cut to refusals and readers;
  - the bug-resolution sketch added (46 lines).
- 2026-12-11: the owner approved removing the PRD layer (D9) and asked that the skills follow current best practice and stay functional after it.
  - A research refresh ([research.md](research.md), 27 sources read) found that we already comply with about 17 practices. It also found 7 divergences and 11 gaps. Taken:
    - the description says what the skill produces and when not to use it;
    - an Example piece;
    - know-how pointers with conditions;
    - gotchas keep a short origin tag (build to delete needs it);
    - a short ordered checklist is allowed where order validates;
    - `SKILL.md` stays under about 5k tokens for compaction;
    - the success measure lives in `evals/<name>/README.md`;
    - evals run with and without the skill, at k=3, on the models that run it;
    - trigger sets;
    - which references a run reads.
  - `outcome-contract.md` §1, §5, §6 and Sources were updated with these.
  - The PRD removal analysis ([prd-removal-analysis.md](prd-removal-analysis.md)) found:
    - 7 hard breaks (`tools/product-html/` imports `tools/prd/build.mjs`; a layout test; the size-skip test; two retrieval cases);
    - soft breaks;
    - 2 runtime items with no home (doc-audit's estimate, ticket-tester's non-goal);
    - 35 metric items to move to `evals/<name>/README.md`.
  - All of it is handed to S2c.
- 2026-12-11: every slice delivered in automatic mode on the owner's request ("implement every slice in automatic mode, commit and push"). Each slice had one independent review; every Critical and High was fixed, and so was each Medium and Low worth fixing. The full suite is green at the shipping HEAD: 2,988 tests, 0 failing.
  - S2b and S5:
    - D13: refusals other than the kept proof and safety ones became warnings;
    - step lines are optional, and `next`, `progress` and `state` ride any line;
    - `--batch` file blocks are atomic and path-safe;
    - the cockpit draws lanes from headings and gates, with `tools/cockpit/sources/legacy-steps.json` for pre-085 ledgers;
    - record calls per bug run, replayed on the 2026-12-07 run: 105 to about 56 (probable, [measure/records.md](measure/records.md)).
  - S3, S4a, S4b and S7a to S7c: every playbook is in the target shape, with its cuts by class in `cuts-S*.md`.
    - `phase.mjs <skill> know-how` lists the reads with their conditions.
    - `run-contract.md` went from 41,195 to 16,449 bytes.
    - The playbooks' total text did not halve. Read whole, bug-resolution's know-how is 159k bytes against 142k for the old phase reads, and feature-development's is 101k against 98k. Reads now fire on a condition, so a run's saving is read in the field (S9), not from the repository.
  - S6a:
    - D3b refuted by the docs: `model:` holds only for the opening `/name` turn ([measure/model-frontmatter.md](measure/model-frontmatter.md));
    - Ship and Finish run in a fresh session (`resume.md` §6), where a standing push or PR answer does not carry over;
    - the test-time growth is ranked in [measure/test-time.md](measure/test-time.md). The first cause is measurement: subagent test time was left out.
  - S6b:
    - D2 was narrowed after review. `full_suite: ci:<check>` counts only when a PR already at the shipping SHA has each named check completed SUCCESS; otherwise the suite runs locally against the baseline.
    - D5: width comes from `overrides:`, default 2, capped at 3.
  - S8: [measure/tools.md](measure/tools.md) lists the unused scripts. Nothing was retired (D7 is the owner's pick).
  - D6: releases are tagged `eos-<plan>` and read as cohorts (eval standard §8), and the authoring standard holds the rule against accretion.
  - Evals: k=3, old (208d949) against new, plus a no-skill arm on the four new outcome cases. Blind graders. Scores are in `evals/feature-development/RESULTS.md` and `evals/bug-resolution/RESULTS.md`.
    - New scored 173 of 180 and old 172.
    - No case dropped beyond one point in one trial.
    - Tokens were +8% for new, mostly in the plan-phase cases.
    - Not run: design-parity and fidelity-judge.
  - Gaps found by the evals:
    - plan-scope Q1 fails in every arm, because the sheets ask too many questions;
    - the fix-scope and both ship-verdict keys do not discriminate against the no-skill arm.
  - Open for the owner:
    - D1, proof by risk class, not applied;
    - D3a, the Orca default main-thread model;
    - D7, which tools to retire.
  - Reported, not fixed:
    - the S5 hard-link Low;
    - `hyperOn` ignores `unverified`, which predates this plan;
    - a kill between a `--batch` file write and its append;
    - the Bitbucket CI read is unproven in the field;
    - `check.mjs` read-when warnings on citations in Hard limits and Gotchas.
- 2026-12-11: a static evaluation ([measure/static-eval.md](measure/static-eval.md)) and the fixes the owner approved after it.
  - Blind reviewers preferred the new text in 15 of 15 playbooks, but the typical run read about as much as before.
  - Fixes:
    - the symptom-only brief is a refusal again (D13 amended);
    - reads by section;
    - `run-records` §4b read at start and §4e on a question;
    - at most three plan questions;
    - labels in feature-development's Done when;
    - sheets §7 condensed with every rule kept.
  - Typical reading: bug-resolution −28%, feature-development −10%, which misses the 25% target. Two review rounds: 8 findings, then 2 Low, all fixed.

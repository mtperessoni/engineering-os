# Plan 076: playbooks as outcome contracts, proof bars held by tools

Status: approved by the owner on 2026-12-09 ("Perfeito"), on the decision sheet of this session, with the three recommended answers ([Decisions](#decisions)); then extended in the same session: an Opus design review of this plan against the research, the best-practice standards updated from the research, and an end-to-end audit of everything else that stiffens the playbooks (text-pinning tests and the like), then the changes. Size L ([R-DEL-05]): slices below, a stop and report at each slice end ([R-DEL-02]).

**Request** (Portuguese, translated): audit our skills as an AI-agent expert would, against current practice; say what is too rigid and whether each task's goal is clear. Then: update the best-practice docs from the research, align feature-development, ticket-tester and bug-resolution with it, cut the useless tests that pin sentences, and audit end to end for anything else that stiffens the processes. Non-negotiable: each of the three guarantees that the code satisfies 100 % of the ticket's acceptance criteria, that front-end work matches the design source (Figma or any other design tool the project or ticket uses), and that the change introduces no new bug or regression, with e2e tests that prove behaviour, criteria, design and layout. Engineering OS stays technology-agnostic.

## Why

Evidence (each audit is in [audit/](audit/); confirmed = read in the files, probable = inferred):
- **Research** ([audit/research.md](audit/research.md)): the 2025-2026 consensus of Anthropic, its engineers and practitioners is goal, verifiable done criteria, hard limits held by tools, gotchas with reasons, few owner stops; the path is the model's. Verification is the highest-return investment; outcomes are graded, not paths; scaffolding is re-tested and deleted as models improve.
- **Entry load** (confirmed): bug-resolution reads about 9.6k words before real work, feature-development 9.4k, ticket-tester 7.8k, each including the whole `_shared/run-contract.md` (6.1k).
- **Done is not at entry** (confirmed): bug-resolution's lives in `assets/closing.md` (read at Finish), feature-development's only in its plan template, ticket-tester's DoD is record completeness.
- **Proof bars held by prose** (confirmed): `checks.mjs` refuses only bug-resolution's G1 and G4; no tool checks that every intake AC has a confirmed row at the shipping HEAD; nothing checks design parity in any playbook; bug-resolution has no design route; ticket-tester gives PASS with "no design"; feature-development's lint and types never run at the shipping HEAD and its proof can stay at a commit that does not ship.
- **Contradictions** (confirmed): 11 in bug-resolution, 5+ in feature-development, 10 in ticket-tester (each audit lists them with file:line).
- **Text tests pin method** (confirmed, [audit/text-tests.md](audit/text-tests.md)): 391 test blocks, 1,648 assertions in `tools/playbooks/*.test.mjs`; about 954 assertions (58 %) pin how the agent works, about 305 guard a hard limit or proof bar, about 389 test tools or structure.
- **Hard limits in prose** (confirmed): `tools/hooks/guard.mjs` (shared-tree git, kill by image name, force push) is built and tested but wired in no settings file.

## Decisions

From the decision sheet (owner: "Perfeito", recommended answers stand):
1. Wire `tools/hooks/guard.mjs` as a PreToolUse hook ([R-SAFE-01] yes given). It blocks only what rules already forbid and steers no method.
2. Proof never scales with size (plan 073 principle 6 and `no-size-skip` stand); what scales with risk is ceremony: map and plan subagents, sheet length, breadth of the QA hunt.
3. The research's sources live in a short Sources section of the new standard; no file in `docs/research/` (which keeps only the owner's measured evidence).

At the end of slice 1 (owner: "siga em frente e implemente tudo que ficou pendente, rode um review ao fim"), the recommended answers stand:
4. Each slice is committed on `main` when done, never pushed.
5. The outcome eval is option A: the existing phase evals (design parity, plan decisions, flow routing, the fidelity judge) plus one new ticket-tester case, 2 trials per arm, the old text (rebuilt from 24f9a46 with `git show`) against the new, run after the rewrites; one review of the combined diff at the end ([R-REV-01]).
6. Design bar: the states and breakpoints the design draws or the criteria name are mandatory; a state the design does not draw is compared against the design system's tokens when the project binds one, otherwise it is named "not covered" on the ship sheet.
7. Intermittent bugs keep the default repeat count; the run may propose a higher one on the go-ahead, with its reason.

Principles every slice holds (the owner's and plan 075's):
- Do not stiffen: no new exact line, count or command as a rule; intent at the step, a default with a recorded exception, facts a tool derives.
- Quality is not for sale: red at the base then green, full suite once per delivery at the shipping HEAD, independent deep-tier review, [R-EVID-01], the safety rules. A proof bar is never lowered; a text test that guards one is retargeted, never just deleted ([R-TEST-03]).
- Technology-agnostic: no framework, test runner, design tool or vendor named in Core; design sources are named by role ("the design source the ticket or project binds"), with Figma as an example only.

## Slice 0 results (amend the slices below)

- **Design review** (Opus, go with changes, 16 findings; all applied below): the new checks must grade outcomes, not records the agent writes (design parity is a runnable check through the project's e2e runner; an AC maps to a test the verification tool ran green at the shipping SHA); `verify.mjs` must serve feature-development and ticket-tester; an outcome eval baseline on the old texts comes before any test is cut; each playbook's guard tests are retargeted in its own rewrite slice; a tool refuses only on an unmet outcome or a hard limit, never on method; sizes are reported targets, not a Done item; the run-contract split keeps every old anchor; no design vendor named in Core; two standing owner stops (plan and ship), the rest "ask at once when"; a check that the review read the HEAD that ships; ticket-tester's verdict computed from records.
- **Rules, standards, shared files, agents** ([audit/rules-standards-shared.md](audit/rules-standards-shared.md), 76 findings): the always-loaded rules are 2,283 words against a 1,200-token budget and state none of the three proof bars, while they spell out method (R-AGT-01's per-phase topology, R-TEST-05's browser method); a proposed text of 921 words is in its Appendix A. Defect: under hyper mode bug-resolution can open a draft PR with a probable AC row (`_shared/hyper.md:24`, `:53`). Shared design proof is a side-by-side screenshot (`_shared/items.md:13`). Standards describe a `playbook-runtime` that was never built.
- **Tools, tests, lint** ([audit/tools-tests-lint.md](audit/tools-tests-lint.md), 113 mechanisms: 7 outcome, 27 safety, 44 structure, 35 method): the costliest method refusal is the per-line label check on sheets and reports (118 to 164 refused lines per trial in plan 069); G1 requires a fidelity-judge file; `install-skill.test.mjs:146` fails on SKILL.md size; doc-audit blocks commits on description wording; only bug-resolution has tools behind the proof bars; `guard.mjs` is wired nowhere.

## Slices

1. **Standards** (Markdown, about 2 h). `outcome-contract.md` (written in slice 0, reconciled with the review); `skill-authoring/best-practices.md` (new rows from the 2026 sources); `playbook-authoring/README.md` (contract first; `playbook-runtime` described as never built); `writing-steps.md` (the step block is for narrow-bridge steps); `efficiency.md` (text tests and instruction bloat); `gates-and-evidence.md` and `definition-of-done.md` where they demand method; the evaluation standard (grade outcomes). Indexes regenerated.
2. **Defects first** ([R-DEL-03], about 1 h, test first). Hyper mode never ships past a probable AC row or a missing design row, in every playbook; `_shared/items.md` proves design by values, not by screenshot.
3. **Always-loaded rules** (Markdown, about 1.5 h). Rewrite `rules/core.md`, `rules/delivery.md`, `rules/bootstrap.md` from the audit's Appendix A: the three proof bars become a rule; method moves to the playbooks and shared files that use it; `rules/index.md` follows. Review by an Opus reviewer.
4. **Outcome eval baseline** (about 1.5 h plus model cost, estimated before it runs). Run the existing `evals/bug-resolution`, `evals/feature-development/design-parity` and one ticket-tester case on the old texts, on the main-thread tier, repeated; record pass rates and cost.
5. **Proof bars in tools** (about 3 h, failing test first). `verify.mjs` modes for feature-development and ticket-tester (touched-flow e2e, lint, types, build at the shipping SHA); `checks.mjs ac` (each intake AC maps to a test stamped green at the shipping SHA, or the owner's manual check); a design parity route (a parity spec the project's runner executes through the e2e kit adapter, stamped green at that SHA; a touched screen without one is named); the review-read-the-shipping-HEAD check; ticket-tester's computed verdict. Generalise `_shared/ac-verify.md` and `_shared/design-parity.md` to any design source, platform, state and breakpoint, and the no-design and no-UI routes.
6. **Method refusals and safety wiring** (about 2 h). The label check reports instead of refusing; G1 keeps its coverage check and drops the mandatory judge file; size tests report instead of failing; doc-audit wording rows warn; `guard.mjs` wired through the install path every profile uses, and the prose it replaces trimmed; `run-contract.md` split into a core and parts read on demand, old anchors kept.
7. **Text tests** (about 1 h). Delete the METHOD tests and assertions; retire or retarget the regression cases that run them; GUARD tests stay until their playbook's slice.
8. **bug-resolution**, 9. **feature-development**, 10. **ticket-tester** as outcome contracts (about 2 h each), from each audit's draft contract: five pieces, two standing stops, gotchas with reason and origin, its GUARD tests retargeted; the slice-4 evals rerun after each, and the slice holds only if the outcome does not drop.

Each slice: one independent review ([R-REV-01]; Markdown-only slices one round plus the recheck), then stop and report. Estimate: about 19 h plus the eval's model cost, against the 10 to 11 h of the first sheet; reported to the owner at the end of slice 1 ([R-DEL-02]).

## Done when

1. `outcome-contract.md` exists and the standards cite it; each of the three `SKILL.md` opens with the five pieces; the S0 load is reported against [context-loading §1](../../docs/architecture/context-loading.md#1-loading-tiers-and-budgets), reduced by moving procedure to on-demand reads, never by cutting a proof bar, a limit or a gotcha.
2. The Done when of all three holds P-AC, P-DESIGN and P-REGRESSION, each refused at its gate by a tool that grades the outcome at the shipping SHA, each check written test first.
3. METHOD text tests and method refusals are gone, GUARD tests retargeted, and `node --test "tools/**/*.test.mjs"` is green against the baseline (24f9a46: 2,771 tests, 1 unrelated failure, `review: a huge message is cut before it is redacted`).
4. The slice-4 evals score no lower after the rewrites; every slice reviewed with no open Critical or High.

## Out of scope

The other twelve playbooks' rewrites (they adopt the standard after this pilot proves it; the shared files and rules they read do change); lowering any proof or safety bar; a pixel-measuring tool beyond the parity spec route; the owner-reserved questions: the intermittent-bug repeat count and whether undrawn states and extra breakpoints join the design bar (asked on the slice sheets).

## Log

- 2026-12-09: audits written ([audit/](audit/)); plan approved; slice 0 started.
- 2026-12-09: slice 0 done (Opus design review: go with changes, 16 findings applied to the slices; audits of rules, standards, shared files, agents, tools, tests and lint). Baseline suite at 24f9a46: 2,771 tests, 1 unrelated failure.
- 2026-12-09: slice 1 done. New `outcome-contract.md`; rewritten `writing-steps.md`, `gates-and-evidence.md` (GT IDs kept), `branching-and-exceptions.md` (exceptions, resume and limits cite the shared runtime), `definition-of-done.md` (PB-DOD checks are the contract and the proof bars); `best-practices.md` BP-31 to BP-39; `efficiency.md` EFF-36 to EFF-38; README, eval-types, field-metrics, formats-and-runner, loops updated; `SKILL.md.tmpl` is the five pieces; `run-state.md.tmpl` removed. Review 1/1 (Opus): 0 Critical, 2 High, 8 lower; all fixed, recheck clean. Tests touching the standards 309/309; doc-audit 0 errors; indexes current. Deviation: three Markdown replacements in `eval-types.md` were made by a script, against [R-EDIT-01]; the result was checked.
- 2026-12-09 handoff: committed 4ae353f (slices 0-1) and 61eb968 (decisions 4-7). Running in worktrees: slices 2+3 (one executor) and slice 5 (another). Next: merge both into `main`; slice 6 (label check reports, G1 judge optional, size tests report, doc-audit wording warns, `guard.mjs` wired through the install path, run-contract split keeping anchors); slice 7 (delete METHOD text tests per audit/text-tests.md, retire or retarget regression cases c4, c20, review-rechecks-by-severity, loop-budgets-and-caps); slices 8-10 (playbooks from each audit's draft contract, calling slice 5's checks); then the eval A/B (decision 5, a new ticket-tester case), then one Opus review of the combined diff (from 24f9a46), fixes, run note.
- 2026-12-09: merged slices 2-3 (1426c44, d025815: `checks.mjs outward` refuses a hyper ship over an unconfirmed AC or open design row; design by values in `items.md`; rules 2,283 to 1,584 words with `R-PROOF-01`, no rule ID removed), slice 5 (d84aad8: `verify.mjs --mode change`, `checks.mjs ac|design|review|proof|verdict`, `proof.mjs`, 23 tests written first), the ticket-tester eval case (3438fa8), slice 6 (e295196: label check and fidelity judge report instead of refusing, size and wording checks warn, `install-hooks.mjs`, run contract split with `shared/subagents.md`). Guard installed by the main session in both profiles with `node tools/hooks/install-hooks.mjs --settings <file>` and confirmed with `--check`. Suite after slice 6: 2,811 tests, 1 known failure. Slice 7 running. Open for the owner: pr-feedback's suite policy against `R-PROOF-01` (F-17); `--spec-runs` default 1 against `ac-verify.md` §1a's 3; giving the team plugin the guard.

[R-DEL-05]: ../../rules/delivery.md
[R-DEL-02]: ../../rules/delivery.md
[R-REV-01]: ../../rules/delivery.md
[R-SAFE-01]: ../../rules/core.md
[R-TEST-01]: ../../rules/core.md
[R-TEST-03]: ../../rules/delivery.md
[R-EVID-01]: ../../rules/core.md
[R-EDIT-01]: ../../rules/delivery.md
[R-DEL-03]: ../../rules/delivery.md

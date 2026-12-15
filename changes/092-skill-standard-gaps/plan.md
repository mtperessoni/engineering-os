# Plan 092: close the remaining gaps between the playbooks and their own standard

Status: S0 built, 2026-12-15, with plan 094; the rest is a draft waiting for the owner's yes on scope and on D1 to D4, D6 and D7 (D5 moved to plan 094). Size L ([R-DEL-05]: more than one slice). Estimate: Phase 1 is 215 minutes in 6 slices; Phase 2 is 300 minutes in 3 slices plus a build whose size S6's triage sets; Phase 3 is 240 minutes in 3 slices (probable: starting values of `playbooks/_shared/estimating.md` §2; no field median exists for this kind of work).

**Requests** (Portuguese, translated): "Identify the ones that need to be improved and create a plan." Then: "And what may be over-reference? Things that are not needed, or are only padding in the skills: map them and add them to the plan." Then: "Also audit which of these references, skills or documents override a behaviour Claude Code already handles itself, such as progressive disclosure. Only the cases where we override what Claude Code already solves." These follow a read-only check, in the same session, of whether the skills and their references follow `docs/standards/playbook-authoring/outcome-contract.md` (goal, done-when and limits; the method left to the model).

## Why

The shape holds. What is left is a checker that reports false warnings, a few real gaps in the references, and two deeper gaps that plan 086 recorded as not met. Every row was read on 2026-12-15 at `a0b3c7a`. Counts are confirmed; the causes in the last column are confirmed unless marked probable.

| Finding | Evidence | Cause |
|---|---|---|
| All 15 `SKILL.md` have Goal, Done when, Hard limits, Gotchas, Stops, Know-how and Example, in that order. Ordered lists remain only on narrow bridges (pr-feedback's Ship, pr-review's posting, ticket-tester's fix commits, e2e-kit's retro) | A heading scan of `playbooks/*/SKILL.md`; plan 086 Outcome, Done when 1 | Plan 086 (in `main`, 29 commits) |
| **13 `read-when` warnings are false positives.** Each flagged line cites a reference inside a Hard limit or a Gotcha (`references/harvest.md` §4) to say where the detail lives, and each of those references already has a Know-how line with its condition | `node tools/doc-audit/check.mjs playbooks`: cron 2, doc-audit 1, e2e-kit 5, product 5. The Know-how lines: `cron/SKILL.md`, `doc-audit/SKILL.md`, `e2e-kit/SKILL.md`, `product/SKILL.md` | `tools/doc-audit/check.mjs:387` judges each pointer line alone. It does not look for another pointer to the same reference that already says when |
| 3 references over 100 lines have no table of contents (LC-25) | `playbooks/_shared/ac-verify.md` (107 lines), `playbooks/bug-resolution/references/reproduction.md` (104), `playbooks/e2e-kit/references/architecture.md` (114) | Real gaps. A reference read by section needs its sections listed at the top |
| 12 `dup-sentence` warnings in subagent briefs | 7 are the one-line pointer "Read `shared/brief-common.md` of the skill first" in `bug-resolution/assets/{fix,investigate}-brief.md`, `feature-development/assets/build-brief.md`, `ticket-tester/assets/{fix,fix-b,plan,prove}-brief.md`. 5 are real repeats: `bug-resolution/assets/fix-brief.md:26` and `investigate-brief.md:12,26` against `diagnose-brief.md`; `ticket-tester/assets/fix-brief.md:11,26` against `fix-b-brief.md` | The pointer is meant to be in every brief (`shared/subagents.md`: each brief is rendered and read on its own), so the checker should not count it. The 5 repeats are probable candidates for `shared/brief-common.md` or for one shared block |
| 3 `dup-sentence` warnings between the two PR-host adapters | `playbooks/_shared/host-github.md` lines 5, 21 and 43 against `host-bitbucket.md` lines 5, 21 and 38 | A run reads exactly one host file (`pr_host`). Linking the shared sentence costs every run one more read; keeping both copies costs a two-place edit (D2) |
| 2 Core docs over the 5,000-token target, 1 duplicate sentence | `docs/standards/evaluation/eval-driven-development.md` (about 5,514), `formats-and-runner.md` (about 5,015); `docs/standards/playbook-authoring/writing-steps.md:14` against `README.md:17` | Real, small |
| Plan 086's Status line says "not merged" | `changes/086-skill-conformance/plan.md:3`; `git log main` holds its 29 commits | A stale record. An audit that reads it reaches the wrong conclusion |
| **41 of the 66 Hard limits of the 12 playbooks a team installs are held by prose only** (50 of 84 across all 15) | A count of lines in each `## Hard limits` that say "Prose" or "Prose only": bug-resolution 4/7, feature-development 6/9, pr-feedback 6/6, pr-review 2/3, ticket-tester 6/8, product 5/6, e2e-kit 4/7, doc-audit 2/5, run-audit 2/5, start-work 1/2, product-ticket 2/4, product-html 1/4 | outcome-contract §1 prefers a hook, a permission, a tool that asks, or a check. Each prose limit is named in its eval README's Not covered list (plan 086), so the gap is declared. In a team repository the permission layer is `.claude/settings.json`, which `init --skills repo` writes (plan 091), so some limits may now have a mechanism that did not exist when 086 classed them (probable) |
| **7 team playbooks have no eval behind the cuts plan 086 made** | Plan 086 Outcome, Done when 3 "Not met": ticket-tester, pr-review, pr-feedback, doc-audit, product, product-ticket, e2e-kit. Their outcome cases exist with one baseline trial each, not blind | Eval spend: ticket-tester's `verdict` case costs 4 to 9 M tokens a trial |
| Whether the references' wording orders a method outside a narrow bridge is unverified | No check measures it; this session did not read the references line by line | outcome-contract §1 lets a reference describe how work is done well, never order one way. Only a judgment read can tell (probable gap; size unknown) |
| **A team-shipped file orders a tool a team does not have.** `_shared/run-contract.md:12` says every fact a gate takes from a command "is read through `rtk proxy <command>` ([R-TOOL-01])", unconditionally. The same rule is cited in `bug-resolution/references/reproduction.md:76` and `ticket-tester/references/fix-to-green.md:45` | `profiles/team.yaml` drops R-TOOL-01 ("rtk is the owner's token proxy; a team does not require it"); `rules/index.md:75` scopes it to "a machine with the token proxy"; `tools/plugin/build.mjs` rewrites none of these lines | A defect (confirmed): on a team machine the command fails, or the run spends calls finding out. run-contract is read at the start of every code-changing run (42 field transcripts in 40 days, `measure/usage.md`) |

### Over-reference: field use and padding

Measured from the session transcripts of the last 40 days (`measure/usage.md`): 64 field sessions ran a team playbook, 330 transcripts with their subagents. Judged by one read-only reader against outcome-contract §1, §3 and §7 and efficiency.md (`measure/filler.md`, every finding quoted; two spot-checked by this session against the source).

| Finding | Evidence | What it means |
|---|---|---|
| **Six files carry most of the reading.** words × field transcripts that read them: `_shared/ac-verify.md` 4,271 × 81; `workspace.md` 3,495 × 55; `review-standards.md` 1,710 × 112; `qa.md` 2,245 × 64; `browser-testing.md` 2,778 × 42; `run-contract.md` 2,332 × 42; `bug-resolution/references/reproduction.md` 3,537 × 26 | `measure/usage.md` | A cut anywhere else saves little. `review-standards.md` is out of scope: the owner accepted its cost and it is never trimmed for tokens without an eval |
| **About 3,900 of the 18,658 words of the other six could leave the always-read path (21 %)**: about 1,250 restate another file (cite it instead), about 2,300 are rare-case detail (move to a file read on its condition, not delete), about 350 are generic advice or history (delete). By file: ac-verify about 770, workspace about 910, qa about 500, browser-testing about 750, run-contract about 0, reproduction about 990 | `measure/filler.md`; spot-checked: `qa.md:59` "After the hunt (the caller's main thread)" is read first by the QA subagent, which never runs it; `browser-testing.md:5` is a statistics paragraph (borderline: it is also the rule's reason) | About 2 % of a run's tokens, since documents are about 10 % of a run (EFF-23). The gain is real but small, and a cut that loses behaviour costs more: each needs an eval or a transcript replay (EFF-29, outcome-contract §7). The restatements are confirmed; the moves are probable |
| **Eleven bundle files were never read by any session in 40 days**, largest `pr-review/references/review-state-and-range.md` (1,299 words), `ticket-tester/references/delegation.md` (669), `pr-review/references/request-and-scope.md` (661), `product/references/define.md` (475) and `design.md` (434) | `measure/usage.md` | Evidence only where the playbook ran in the field: ticket-tester (8 runs) and product (9). pr-review ran once and pr-feedback, e2e-kit and doc-audit at most once, so their unread files prove nothing yet. Assets read by a tool (`brief.mjs render`, the kit template) undercount by design |

### Overrides of what Claude Code already does

Moved to plan 094 (`changes/094-native-overlap-cleanup/plan.md`), which owns every native-overlap item after one more independent review layer: the re-read of `SKILL.md` after a compaction, the description treated as a model trigger for skills that ship with `disable-model-invocation`, and two more the review found. This plan keeps only the `rtk` defect (S0), which is not a native overlap.

## Decisions for the owner

| # | Decision | Recommendation | On yes / on no |
|---|---|---|---|
| D1 | **Fix the checker, not the skills, for the 13 `read-when` warnings.** A reference pointer in `SKILL.md` passes when any other pointer to the same reference in that `SKILL.md` says when to read it | Yes: rewording 13 correct citations to satisfy a line-by-line check adds words to every start load and changes no behaviour | Yes: S1. No: S1 rewrites the 13 lines instead ("… (read `references/harvest.md` §4 when you plan a promotion)") |
| D2 | **The two host adapters keep their 3 shared sentences.** The checker gets an exemption for files that state they are alternatives (both open with "Read when: `pr_host` is …") | Yes: only one is ever read, so a link costs a read per run for no gain | Yes: S4 adds the exemption with a test. No: S4 moves the 3 sentences into `shared/outward.md` and links them |
| D3 | **S6, the prose-only limits.** First a read-only triage of the 41, then a build of only the limits an existing mechanism can hold (a deny or ask rule the install already writes, an existing `checks.mjs` call), with no new script, hook or schedule | Yes: your standing preference is derive first, no new tooling, never block a run to enforce behaviour (plan 086 D7). What no mechanism can hold stays prose and named | Yes: S6a now, S6b sized at its sheet. No: S6 dropped; the limits stay as 086 left them |
| D6 | **Padding: cite first, move second, never cut on the audit alone.** Phase 3 turns the confirmed restatements (about 1,250 words) into citations, then moves the probable rare-case detail (about 2,300 words) into files read on their condition, each slice held by the phase evals of bug-resolution and feature-development at k=3 on two arms (before and after), and reverted when a case loses more than its noise band | Yes, after Phase 1 and after plan 093 lands (both touch `_shared/`) | Yes: S9, S10. No: the padding stays, reported in `measure/filler.md` |
| D7 | **Never-read files are checked, not deleted.** For each never-read file of a playbook with field runs (ticket-tester's `delegation.md`, product's `define.md` and `design.md`), compare its Know-how condition with what the runs did; a condition that never fired in runs that reached its phase is reworded or the file folds into `SKILL.md`. Files of playbooks with one field run or less wait for the cohort | Yes | Yes: S11. No: they stay as they are |
| D4 | **S7, eval spend.** Run the existing outcome cases at k=3, on two arms (current against the pre-086 skill), for pr-review and pr-feedback only: the two a team uses most after feature and bug. ticket-tester runs only on a separate yes because of its cost | Yes for pr-review and pr-feedback; ticket-tester on its own yes | Yes: S7. No: Done when 3 of plan 086 stays not met, and its eval READMEs say so |

## Phase 1: before the team install (215 minutes)

The 12 team playbooks ship from this repository. These slices make the first installed version clean. Each changes the skills' text or the checker only, never behaviour.

| # | Slice | Done when | Estimate |
|---|---|---|---|
| S0 | The defect a team would hit: the `rtk proxy` sentences of `_shared/run-contract.md:12`, `bug-resolution/references/reproduction.md:76` and `ticket-tester/references/fix-to-green.md:45` hold only "when the token proxy is installed", so a team machine reads the runner's own output directly (the compaction re-read that was part b is plan 094's #1) | No team-shipped line orders `rtk` without that condition (`grep -rn "rtk" dist/plugin/skills` after `node tools/plugin/build.mjs`); `node --test tools/plugin/` green | 20 |
| S1 | `check.mjs` `read-when` (D1): a pointer passes when another pointer to the same reference in the same `SKILL.md` has its condition. Test first, offline: a fixture with a citation plus a conditional Know-how line (red at the base, green after), and a fixture with a citation and no Know-how line (still warns) | `node --test tools/doc-audit/` green; `check.mjs playbooks` reports 0 `read-when` | 45 |
| S2 | A contents list in the first 25 lines of `ac-verify.md`, `reproduction.md` and e2e-kit's `architecture.md`. Headings and anchors only, no text changes | `check.mjs playbooks` reports 0 `ref-contents`; `anchor` 0 errors | 25 |
| S3 | The briefs: the checker skips the brief-common pointer sentence in `assets/*-brief.md` (with a test). The 5 real repeats either move into `shared/brief-common.md`, when they hold for every brief that reads it, or into one block that both briefs of the pair point to. `brief.mjs render` must still render each touched brief | `check.mjs playbooks` reports 0 `dup-sentence` in `assets/`; `node --test tools/run-state/brief.test.mjs` green; each touched brief renders with no `unfilled:` line | 60 |
| S4 | The host adapters (D2): the exemption and its test, or the move into `outward.md` | 0 `dup-sentence` between the host files; `node --test tools/doc-audit/` green | 20 |
| S5 | Core docs: move a section of each of the two oversized evaluation standards into a file read on demand, linked with its condition; link the `writing-steps.md` sentence instead of repeating it; correct plan 086's Status line | `check.mjs docs/standards` reports 0 `doc-size` and 0 `dup-sentence`; plan 086 line 3 matches `git log` | 45 |

Phase 1 ends with one independent review of its combined diff ([R-REV-01]) and `node --test` of `tools/doc-audit/`, `tools/run-state/` and `tools/playbooks/`. The plugin `CHANGELOG` gets a patch line, because the wording changes and no capability is added.

## Phase 2: after the team install (300 minutes plus S6b)

| # | Slice | Done when | Estimate |
|---|---|---|---|
| S6a | Read-only triage of the 41 prose-only limits (D3), one row each: the limit, the mechanism that could hold it (`permissions.deny`/`ask` in the installed settings, an existing `checks.mjs` command, `ledger.mjs` validation), or "stays prose" with the reason. Written to a planned `limits.md` in this folder and shown as a decision sheet | Every one of the 41 rows has a class; the sheet is answered | 90 |
| S6b | Build the rows the owner approved, each with a test red at the base, and update the limit's line from "Prose" to its mechanism and the eval README's Not covered list | Each approved row is held by its mechanism, with its test; `check.mjs` 0 errors | set at S6a's sheet |
| S7 | Evals (D4): pr-review and pr-feedback, existing cases, k=3, current against pre-086 | Results in each `evals/<name>/RESULTS.md`; a case that loses by more than its noise band opens a revert or fix proposal, never a regenerated expectation ([R-TEST-03]) | 120 |
| S8 | A judgment read of the references of the 12 team playbooks against outcome-contract §1 and §3 (does a reference order a method outside a narrow bridge?) with `/doc-audit`'s judgment checklist; findings only | A findings sheet with file, line, quote and the proposed change. The fixes are a later delivery | 90 |

## Phase 3: padding and never-read files (240 minutes)

Starts after Phase 1 and after plan 093 (another session's install cleanup, which edits single sentences of `_shared/brief-common.md`) has landed, because both touch `_shared/`.

| # | Slice | Done when | Estimate |
|---|---|---|---|
| S9 | Restatements to citations (D6): the confirmed F1 findings of `measure/filler.md` in ac-verify, qa, browser-testing, workspace and reproduction, each cited where the cited file is already in that reader's load path; otherwise kept | The phase evals of bug-resolution (3 cases) and feature-development (4 cases), k=3 on two arms, lose no case beyond its noise band; the words saved per file recorded against `measure/filler.md` | 120 |
| S10 | Rare-case detail to on-demand files (D6): each probable F4 move gets its own file under the same folder and a Know-how or opening line with its condition; the main-thread text that a subagent reads first (qa.md "After the hunt", reproduction's return handling, workspace's PR-branch form) moves first | The same evals as S9; `tools/playbooks/start-load.mjs` shows the start load of bug-resolution and feature-development lower than at the base | 90 |
| S11 | D7 (the never-read files of ticket-tester and product; the descriptions and the L1 meter moved to plan 094) | Each D7 file has a row: condition, the field runs that reached its phase, verdict | 30 |

## Out of scope

- The start load of bug-resolution and feature-development (plan 086 D6, answered no: "report the figure, revisit after the field read"). The team install provides the cohort that 086's S15 waits for; the revisit is 086's, not this plan's.
- The 4 gotchas with no recorded origin (`changes/086-skill-conformance/measure/ablate.md`): they belong to alert-resolution and cron, which a team does not install, and they stay on 086's ablation list.
- Re-keyed evidence IDs (086 D3, no) and new tool features (086 D7, no).
- Any new hook, schedule or script, and any check that refuses a run for its method (outcome-contract §2, "What a tool may refuse").
- The `tool-term` info findings (39): they are informational by design.
- `_shared/review-standards.md`, the third-largest read: the owner accepted its cost, and it is never trimmed for tokens without an eval.
- Any cut that rests on `measure/filler.md` alone (D6), and deleting a never-read file of a playbook with one field run or less (D7).
- The native mechanisms checked and found to fit (progressive disclosure, large output, background work, subagent resume, worktrees, session resume, session-start env, permissions): no change, see "Overrides of what Claude Code already does".

## Done when

1. `node tools/doc-audit/check.mjs playbooks docs` reports 0 errors and 0 `read-when`, `ref-contents`, `dup-sentence` or `doc-size` warnings (Phase 1).
2. Each checker change has a test red at the base and green after; a citation with no conditional pointer anywhere in its `SKILL.md` still warns (S1).
3. Every one of the 41 prose-only limits of the team playbooks has a class on an answered sheet, and each approved row is held by its mechanism, with a test (S6).
4. pr-review and pr-feedback have k=3 results on two arms, recorded (S7).
5. No team-shipped file orders `rtk` without its condition (S0).
6. Every padding change of Phase 3 is held by the phase evals at k=3, or reverted (S9, S10); D7 is applied or answered no (S11).
7. One independent review per phase leaves no Critical or High open, and the touched tools' suites pass.

## Log

- 2026-12-15: drafted from the owner's request, after a read-only check of the 15 `SKILL.md` files, `check.mjs` over `playbooks/` and three `docs/` folders, and plan 086's Outcome and decisions. Nothing is built.
- 2026-12-15: extended on the owner's two follow-up requests: the field reads of the last 40 days (`measure/usage.md`), one read-only padding audit of the six heaviest non-review files (`measure/filler.md`, two findings spot-checked), the native-behaviour check against the Claude Code docs, and the `rtk` defect found on the way. Plan 093 (another session) edits `_shared/brief-common.md` meanwhile; Phase 3 waits for it.
- 2026-12-15: the native-overlap items (S0 part b, D5 and its half of S11) moved to plan 094, which owns them after an independent review layer.
- 2026-12-15: S0 built with plan 094 (done-when 5 met): the proxy sentences of `_shared/run-contract.md:12`, `bug-resolution/references/reproduction.md:76`, `ticket-tester/references/fix-to-green.md:45` and `checks-and-proofs.md:8`, and the two "passthrough of §1" lines of `_shared/workspace.md`, hold only on a machine with the token proxy; a plugin build to a temporary folder holds no unconditional `rtk` line in its skills (the tools only tolerate the prefix); `node --test tools/plugin/` passes.

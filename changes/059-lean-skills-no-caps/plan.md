# Plan 059: light skills by structure, not by caps

Status: approved 2026-11-18 ("Sim, me retorne tudo pronto"), on the recommended option of D1, D2 and D3. Written by `engineering-os-25` after the owner's audit of plans 056 to 058 ("a skill deve ser leve e usar progressive disclosure [...] mas não faz sentido ficar limitando").

## Why

The audit of 2026-11-18 (this session, read-only) found two kinds of gaps.

**1. Size caps that fail tests and force cuts.**
- The canonical design already treats size as a target that warns, not a hard limit:
  - `docs/architecture/context-loading.md` §1 sets the token targets;
  - `tools/doc-audit/check.mjs` reports `skill-size` and `s0-load` as `warn` and `info`.
- Six tests turn those targets, or their own numbers, into hard failures:

| Test | Cap |
|---|---|
| `tools/playbooks/feature-development-skill.test.mjs:22` | body ≤ 4,000 tokens |
| `tools/playbooks/split-skills.test.mjs:52` | SKILL.md < 14,000 bytes |
| `tools/playbooks/ticket-tester-skill.test.mjs:23` | SKILL.md < 14,000 characters |
| `tools/playbooks/subagent-rules-across-skills.test.mjs:107` | pr-feedback SKILL.md ≤ 8,192 bytes |
| `tools/install-skill.test.mjs:204` | ≤ 300 lines per installed skill |
| `tools/playbooks/budget.test.mjs:78-108` | run contract ≤ 34,984 bytes; start load ≤ 6k tokens; pre-gate load ≤ 10k tokens |

- Effect (confirmed, plan 058 log): pr-feedback and feature-development sat at their limits. To fit, plan 058 cut a rationale and the "Merged dev into" host-sync marker, which tells the agent how to recognise a base sync made on the host. That marker is behaviour, not prose.
- The caps also restate the numbers of context-loading §1 in four places (R-SSOT-01).

**2. Loop and fidelity rules that can stop good work.**
- **pr-feedback counts review rounds for the whole life of a PR.** The text says `round <n>/5`, counted from its replies, so the sixth `/pr-feedback` the owner asks for on a long PR stops. R-REV-01 caps the self-review loop inside one delivery. It does not cap the owner's requests. (Branch `plan-058-s2`.)
- **"A round worse than the one before" has no definition**, in R-REV-01 or in `exceptions.md` §3. A round over a fix diff that finds one new High can read as worse and stop early. `loop-caps.test.mjs` then requires that exact phrase in every paragraph that has "at most N rounds", which makes the prose formulaic.
- **Each visual difference becomes a numbered question, and hyper never closes it** (plan 056, `ac-verify.md` and feature `tests.md`). A Figma-linked ticket then yields many trivial questions (1 px, font rendering). That exceeds the 5-question batch of `exceptions.md` §3, and a hyper UI run cannot end.
- **Each fidelity-judge line `unclear` is a question asked at once, hyper too, and never passes on its own** (plan 056, bug-resolution step 10). A ticket without precise steps stops every run. The strict part stays: no reproduction means no fix, and hyper stops at G-REPRO, as plan 056 already makes it. Only `unclear` is in question here.

## Goals

- G1. Every skill stays light through progressive disclosure, and the tests hold that by its structure, not by a byte count:
  - SKILL.md is an index;
  - each phase or reference is read when its step starts;
  - references sit one level deep and say when to read them.
- G2. No size number fails a test, except the two the Agent Skills spec sets: a 500-line body and a 1,024-character description. The targets of context-loading §1 stay, reported as warnings, and they live in that one place.
- G3. No loop cap stops work the owner asked for, and "worse round" means one thing everywhere.
- G4. The strict bug-resolution rules stay strict; only the cases that stop on ambiguity become sheet items:
  - no fix without a reproduction or the owner's G-REPRO answer;
  - a `not performed` fidelity line stops the run.

## Slices

### Slice 1a: structure checks instead of size caps (no overlap with open branches)

- Files:
  - `tools/playbooks/split-skills.test.mjs`
  - `tools/playbooks/subagent-rules-across-skills.test.mjs`
  - `tools/playbooks/budget.test.mjs`
  - `tools/install-skill.test.mjs`
  - `tools/doc-audit/check.mjs` and its test
  - `docs/architecture/context-loading.md` §1
  - `docs/standards/playbook-authoring/README.md`
  - `docs/standards/playbook-authoring/efficiency.md`
- Remove the byte, line and token assertions listed in Why, except the spec's 500 lines and 1,024 characters. The `loads, for the record` test and `check.mjs` keep printing each skill's size and S0 load.
- Add one structural test over every skill under `playbooks/`:
  - its SKILL.md has the phase table with "Read on entry", or is a skill with no phases whose references are all pointed to;
  - no reference is more than one level deep (LC-05);
  - every reference says when to read it in its first lines (the `read-when` check, which becomes an error);
  - no file outside the S0 reads is loaded before its phase.
- In context-loading §1, the "Budget" column becomes "Target (warns)". It gains one sentence: over a target, split into a reference read on demand; never cut an instruction that changes behaviour to fit.
- In README "When the core outgrows its budget", keep the split order and drop "budget" as a limit.
- In efficiency.md, line 63 and EFF-29 drop the run-contract ceiling. The rule that a new rule brings a measured gain stays; the "takes room from another" clause goes.
- Case: the structural test is red on a fixture skill that inlines a phase or nests a reference two levels deep, and green on the 14 playbooks.

### Slice 1b: the caps inside open branches (after 056 and 058-s2 land)

- Files:
  - `tools/playbooks/feature-development-skill.test.mjs`
  - `tools/playbooks/ticket-tester-skill.test.mjs`
  - `playbooks/feature-development/SKILL.md`
- Remove the 4k-token and 14k-character assertions.
- Restore the "Merged dev into" marker in feature-development Ship §2, as before plan 058's trim.
- Check that the SKILL.md still reads as an index. Text that grew past the target moves to `references/` with a read-when line instead of being cut.

### Slice 2: loop caps (after 058-s2 lands)

- Files:
  - `rules/delivery.md` (R-REV-01)
  - `playbooks/_shared/exceptions.md` §3
  - `playbooks/pr-feedback/SKILL.md` (Review)
  - `tools/playbooks/loop-caps.test.mjs`
  - `docs/standards/playbook-authoring/loops.md` (LP-02 only)
- "Worse": a round with more Critical plus High findings than the round before, counted over the same scope. A round over a fix diff compares only the findings inside that diff. One sentence goes in R-REV-01; `exceptions.md` §3 cites it.
- pr-feedback counts its self-review rounds per invocation (`round <n>/5` inside one `/pr-feedback` request). Each new request from the owner starts again at 1.
- `loop-caps.test.mjs` checks meaning, not phrasing:
  - a review loop names a number and cites `[R-REV-01]` or `exceptions.md` §3;
  - a cap tighter than the rule says why;
  - the exact "worse than the one before" match goes.

### Slice 3: fidelity and visual questions (after 056 lands, or inside 056 if its session takes it)

- Files:
  - `playbooks/_shared/ac-verify.md`
  - `playbooks/feature-development/references/tests.md`
  - `playbooks/feature-development/assets/ship.md`
  - `playbooks/bug-resolution/references/phases/p1-reproduce.md` (step 10)
  - `playbooks/bug-resolution/assets/go-ahead.md`
  - the tests that assert those lines
- Visual:
  - a difference in an item, its order, its copy or its state is a numbered question;
  - layout and pixel differences are one note on the ship sheet with the capture;
  - questions keep to the 5-per-batch limit of `exceptions.md` §3.
- Fidelity (decision D1 below):
  - `not performed` still stops at once, hyper too;
  - `unclear` goes on the go-ahead sheet as `probable`, naming the missing fact, so the owner answers it at the gate that already exists.

## Order and coordination

- Slice 1a can start now, in its own worktree from `main`: none of its files is changed on `plan-058-s2` or the 056 branches (checked 2026-11-18 with `git diff --name-only`).
- Slices 1b, 2 and 3 touch lines that `plan-058-s2` and the 056 branches change. The `engineering-os-056-learn` worktree also holds uncommitted edits to `feature-development/SKILL.md`, `dod.md` and bug-resolution, so plan 056 is still active.
- These slices start only after those branches land on `main`, or are handed to the session that owns the branch.
- Announced to `engineering-os-76` on 2026-11-18, with the file list; its answer goes into the Log.
- The six uncommitted model-ID lines in the main checkout belong to plan 056 slice 1a. This plan does not touch them.

## Out of scope

- Merging `plan-058-s2` or the 056 branches (the owner's call).
- Cost choices plan 058 took as assumed: D3, the watch after every push, and D4, the reviewer on every product-ticket draft. They are listed for the owner, not changed.
- The model-ID pinning.
- The 500-line and 1,024-character spec limits.
- The R-SCOPE-01 decision for the cron intake (plan 058 D2).

## Decisions (for the owner)

- **D1. Fidelity `unclear`.**
  - A) Goes on the go-ahead sheet as `probable`, naming the missing fact; under `--hyper` it is recorded as assumed and the run goes on, while `not performed` still stops. Recommended.
  - B) Stays a stop at once (plan 056 as written).
- **D2. Run-contract ceiling** (`budget.test.mjs` `CONTRACT_CEILING`).
  - A) Becomes a reported size, like the skills. Recommended.
  - B) Stays a hard cap, because every playbook inherits the contract.
- **D3. Read-when check.**
  - A) Becomes an error, as the structural replacement for the caps. Recommended.
  - B) Stays a warning.

## Done when

1. No test under `tools/` asserts a byte, line or token limit on a skill or the run contract, except the spec's 500 lines and 1,024 characters (`grep` over `tools/**/*.test.mjs`, recorded).
2. The structural test passes on all 14 playbooks and fails on its two red fixtures.
3. R-REV-01 defines a worse round. pr-feedback counts rounds per invocation, and `loop-caps.test.mjs` passes without matching the exact phrase.
4. The "Merged dev into" marker is back in feature-development Ship. The playbook and installer suites pass, apart from failures that are already on `main` and are named as such.

## Estimate

About 150 minutes over four commits: slice 1a 60, slice 1b 20, slice 2 35, slice 3 35, review included. One PR per slice group is not needed: this is Core, committed to `main` like plans 057 and 058.

## Log

- 2026-11-18 (`engineering-os-25`): plan written from the read-only audit. Overlap with open branches checked. Coordination message sent to `engineering-os-76`.
- 2026-11-18: `engineering-os-76` is the plan 056 session.
  - It is fixing tests on `plan-056-learn`, then running its review, then landing on `main` (ff-only), probably within the hour.
  - It asked that 059's edits to `feature-development/SKILL.md`, `feature-development-skill.test.mjs` and `fidelity-judge-brief.md` wait for that landing. Agreed.
  - It will message this session when `main` has 056.
  - It said 056 does not touch `ac-verify.md`. `git diff be69a6a plan-056-learn` shows it does (the capture row and Proxy flows), and also `tests.md` and `ship.md`. This was told back to it, and slice 3 waits for all of them.
  - Plan 058 (`plan-058-s2`) has no active session; its landing is the owner's call.
- 2026-11-18: the owner said "Sim, me retorne tudo pronto". D1-A, D2-A and D3-A were taken as recommended.
  - The work runs in worktree `engineering-os-059`, branch `plan-059`, from `main` at `be69a6a`.
  - The baseline is the playbook, installer and doc-audit suites, 268 tests: 2 fail on `main` already (start-work's route table, product-ticket's `eos-kind` in the installer test).
- Slice 1a done:
  - The size assertions are removed from `split-skills`, `subagent-rules-across-skills` (pr-feedback 8,192 bytes), `install-skill` (300 lines) and `budget` (start 6k, pre-gate 10k, the run contract's byte ceiling). The loads print against their targets in `loads, for the record`.
  - The `ticket-tester-skill` cap moved to slice 1b, because plan 056 changes that file.
  - D3-A, applied in part: a reference or shared file with no read-when line is now an `error` of `check.mjs`. It blocks the pre-commit and fails the new real-tree test in `budget.test.mjs`. The read-when check on a SKILL.md pointer's wording stays a warning, because it is a prose regex, and making it an error would add the kind of rigidity this plan removes (deviation from D3-A as written).
  - The new test was red on 5 `alert-resolution` references without a read-when line, which now have one.
  - Docs:
    - context-loading §1 already said only the spec limits and L0/L1 fail; it now says no test turns a target into a failure, and never to cut behaviour to fit;
    - the playbook-authoring README and efficiency (EFF-29, The debt) are updated;
    - the feature-development PRD's start-load row now says "reported".
  - Suites: 306 tests, 304 pass. The 2 failures are the baseline ones. The doc audit of the touched docs exits 0.
- 2026-11-18, landing:
  - Plan 056 landed on `main` at `da72c4a`, through its own session. The model-ID lines landed in `d7f181b`.
  - On the owner's answer ("Eu levo o 058 a main"), `plan-058-s2` was merged with no conflicts as `54086fb`. Full suite before and after: the same 3 failures as `main`, the third being the pr-review huge-message timing test. `plan-059` was rebased on it.
- Slice 1b:
  - The 4k-token body and 8k load caps of `feature-development-skill.test.mjs` are now diagnostics.
  - Also removed: the 14k-character cap of `ticket-tester-skill.test.mjs`, and a 4th cap the first scan missed, the 8 KB one of `pr-feedback-skill.test.mjs`.
  - Ship §2 names the "Merged dev into" commit again, with a test that was red first.
- Slice 2:
  - R-REV-01 defines a worse round: more Critical and High than the round before, over the same scope; on a fix diff, only the findings inside it. `exceptions.md` §3 cites it.
  - pr-feedback counts its rounds within one request.
  - `loop-caps.test.mjs` checks that a review cap cites R-REV-01 or `exceptions.md`, not the exact phrase. Its 2 new tests were red first.
- Slice 3:
  - D1-A and the visual "note only" option conflicted with plan 056's O1, the owner's answer of the same morning: the ticket is followed strictly, the layout matches the frame, and the run stops and asks under hyper too. Asked at once (R-ASK-01). The owner chose to keep O1 and cut the cost:
    - fidelity: the `not performed` and `unclear` lines go in one fidelity question, numbered by item, with the fact the judge lacked; still a stop, hyper too;
    - visual: a difference in an item, its order, copy, state, position or size is still a question, one per frame; rendering noise is not a difference.
  - D1 of this plan is therefore replaced by those answers. `checks.mjs g1` is unchanged, since it still takes one answer line per item.
  - feature-development states the noise rule in its own `tests.md`, because it loads no `ac-verify.md` (its "no contract machinery" test).
- Full suite: 2,122 tests, 2,118 pass; the 3 failures are on `main` too. No size assertion is left in the skill tests but the spec's 500 lines and 1,024 characters (scan recorded in the session).
- Review 1/5 (`eos-reviewer`, fresh context, over `54086fb..e101cf3`): no Critical or High; 4 Medium and 5 Low. All were fixed:
  - context-loading §1 contradicted itself, so it now names its two failing structure checks, and the other standards cite it instead of restating it;
  - `eval-types.md` lists the new blocking `read-when` error;
  - the visual list gains colour and type, so it loosens nothing O1 covers;
  - R-REV-01 now has one reading: a round over a fix diff is counted against the round before in full;
  - p1 no longer reads as N questions and then one;
  - the PRD's 8k row says "reported";
  - doc-audit's judgment checklist matches the new severity.
- Deviations:
  - The structural part of slice 1a is narrower than written. A reference nested two levels stays a warning, because ticket-tester has three such references and an error would force a restructure outside this plan. "Nothing loaded before its phase" is the existing phase-table test of `budget.test.mjs`.
  - Done-when 2 is therefore met by two red-first cases: the real-tree test, red on 5 alert-resolution references, and the severity fixture in `check.test.mjs`. There is no separate fixture skill.
  - R-EDIT-01: the last review fixes to 4 Markdown files were applied by a Node script with exact single-match replacements instead of direct edits; the diff was checked.
- Suites after the fixes: playbook, run-state, installer and doc-audit, 433 tests, 431 pass, with the 2 baseline failures. The full doc audit exits 0.

## Done when: status

1. Met: no byte, line or token assertion on a skill or the run contract is left in `tools/`, except the spec's 500 lines and 1,024 characters (scan of `tools/playbooks` and `install-skill.test.mjs`).
2. Met with the deviation above: the structure checks pass on every playbook and were red first.
3. Met: R-REV-01 defines a worse round, pr-feedback counts rounds within a request, and `loop-caps.test.mjs` passes without the exact phrase.
4. Met: "Merged dev into" is back in feature-development Ship. The suites pass apart from the failures already on `main`: start-work's route table, product-ticket's `eos-kind`, and the pr-review timing test.

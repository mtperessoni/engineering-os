# Independent review of plan 096 v1 (2026-12-16)

One `eos-reviewer` on Opus, read-only, given the plan, its evidence and the owner's four questions (does it improve, is it good practice, does it bring the efficiency, does it make the process rigid), not this session's reasoning. Its return, as returned:

Overall verdict: **go with changes** (all findings probable until the session checks them).

1. Will it improve? **Partly.** T-B1 is the big real win: in cc51's suite output the libs/settings jest run took 39 s (26 suites) vs 22 min for the whole suite. T-B2/T-B3 are real but overlap 095 and each other; T-B4 does not remove F4's cost; T-B5 targets a cost that came from two defects; T-B6 saves about 4 min once.
2. Best practices: **Partly.** It lowers owner bars without amending outcome-contract §2/§7, and opens real regression gaps (build, cross-module related tests, type errors in dependents).
3. Efficiency: **Partly.** The projection double counts; misses cheaper wins (suite in background never waited on; base baseline cached by SHA).
4. Not rigid: **No.** The 10-minute stop and T-B6 are new rigid rules.

High
- H1: Done when item 3 drops build and related tests (any-module importers, verify.mjs:701-707) from P-REGRESSION; with T-B1 a test in apps/ importing a changed libs/ file is no longer run anywhere. Fix: item 3 = touched modules' tests + related tests + build.
- H2: T-B5 judges types only inside changed files, so a changed exported type that breaks dependents goes unseen. F5's cost came from defects (wrong tree path, library version), not the base run. Fix: keep lint per-file; for types cache the base error list by base SHA + lockfile and reuse across runs.
- H3: G4 requires G1's reproduction spec green at HEAD (checks.mjs:256-337, plan 051), and in both runs that spec was also AC-1's proof. T-B3 thus changes G4 and AC-1's proof while the plan says P-AC is unchanged. Fix: say AC-1 maps to the promoted unit test under T-B3, add the plan 051 G4 check to "What is removed", spell it out in D1.
- H4: outcome-contract.md:43 ("never lowers them") and :96 ("Proof bars are not candidates") stand while T-B1 drops the full suite, and only T-B3 got an owner decision. Fix: a decision row for T-B1; S1 amends §2 and §7.
- H5: "The PR's CI runs it anyway" is unverified; for project `a` CI statuses are unreadable to the agent (environment.md:88) and CI runs only after the push. Fix: run the suite in the background never waited on, or name per project that CI runs and gates; mention the `full_suite: ci:` / `none` bindings.
- H6: "past 10 min the run stops" is a new forced stop tied to size, against outcome-contract.md:27, :73, :79, and duplicates `stop_at_min`. Fix: a target reported on the ship sheet, or fold into `stop_at_min`.
- H7: the removal table misses files D3 covers: product/references/build.md:30; feature-development assets plan.md:29, ship.md:10, validate.md:9, map-brief.md:24; ticket-tester assets/fix-sheet.md:10/:23, references/fix-to-green.md:33/:54/:55, test-plan.md:125; e2e-kit architecture.md:97/:102, kit-template README.md:38, docs/writing-a-spec.md:48 ("N of N"); verify.mjs:56 (suite also MUST in change mode).

Medium
- M1: T-B6 turns a run choice into a ban from one 4-minute cost and conflicts with R-SCOPE-03. Fix: Lows to Not done by default; a Low fix reruns only what it reaches.
- M2: F4 is mis-attributed: cc51's fe-batch-1 ran 149 specs, all failed, from a wrong `--e2e` value; batch 2 ran 1. Reuse at the same tree already exists (ac-verify.md:60, :64). Fix: relabel as a tool gap; take T-B4 out of the projection.
- M3: the projection double counts (cc51's F2 reruns were inside fidelity rounds that 095's `--repeat-each 1` removes; 272d's F2/F3 savings hold only if D1 is yes). Fix: project per D1 answer and net of 095.
- M4: "module" needs per-runner detection; a repo with one root config makes the module the whole repo. Fix: a project binding, defaulting to the repository; note dependents as the gap.
- M5: T-B3's "matches G1's reason" can reuse verify.mjs:687-694, but `--failure` accepts any text. Fix: anchor on 095's OBS label; without a match the e2e runs once.
- M6: T-B2: deterministic at the base can still be flaky at HEAD (a timing fix); runs ending on an environment error are not addressed. Fix: allow repeats when the diagnosis names timing; pre-assertion endings count toward neither k nor N.
- M7: S1 "may start at once" but verify.mjs:56 still requires the suite until S3: rule and tool disagree. Fix: land S1 with S3.

Low
- L1: working-defaults §8 is read on its "Read when", not by every session; G1 and the kit are playbook concepts. Consider `_shared/qa.md` as home with §8 pointing to it.
- L2: measure/runs.md:26 "red 2 of 5 at the base" reads like flakiness; it is 1/1 red with 2 of 5 cases failing.
- L3: ac-verify.md:65 "Settle the tree" and go-ahead-to-finish §3 "Warm the stack" are paid gotchas, not method; keep them, and estimating.md:20 for runs where the suite still runs; qa.md B6 is unmapped.
- L4: 095 will shift line numbers in SKILL.md, reproduction.md, checks.mjs; re-anchor S2/S3 after it merges.

# Practice research (2026-12-16)

One read-only research pass. [C] read in the source; [P] seen in excerpts or secondary summaries; [U] not verified.

## Instructing agents about tests
- https://code.claude.com/docs/en/best-practices [C]: prompts, CLAUDE.md and skills are non-deterministic; hooks and CI are deterministic; "if something has to happen every time, make it a hook"; give the exact test commands and how to run one file; ask for evidence (the command and its output); keep the enforced set small.
- https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices [C]: degrees of freedom: high when many approaches are valid, low (an exact script) when operations are fragile and consistency is critical; prefer scripts for deterministic operations; validator, fix, repeat loops.
- https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices [C]: do not hard-code or special-case tests; "tests are there to verify correctness, not to define the solution"; "it is unacceptable to remove or edit tests".
- https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5 [C]: Opus 5 verifies its own work; explicit verify steps cause over-verification and can be removed with no loss in quality.
- https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-sonnet-5-5 [C]: at low effort Sonnet 5.5 can report done without a check; "run a real check that exercises the change… a check command that failed to start does not count"; "stop when checks pass, no extra review rounds" cut session cost by about a third with no quality change.
- https://www.anthropic.com/engineering/building-effective-agents [C]: agents need ground truth from the environment; code is verifiable through automated tests; include stopping conditions.
- https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents [P]: the right altitude, between brittle rules and vague guidance.
- https://martinfowler.com/articles/harness-engineering.html [P]: guides before, sensors after; computational sensors (tests, types, lint) are cheap and deterministic.

## Change-based selection
- https://engineering.fb.com/2018/11/21/developer-tools/predictive-test-selection/ [C, abstract]: over 99.9% of faulty changes and 95% of failures caught at half the cost.
- Google TAP (ICSE-SEIP 2017) [P]: of 5.5M affected tests in a period about 63K failed; failures sit near the changed code. Presubmit blocks; postsubmit runs all affected near HEAD.
- Shi, Zhao and Marinov, regression test selection on Travis CI [P]: selection missed 39 failures a full rerun caught, almost all flaky.
- https://nx.dev/docs/features/ci-features/affected [P]: affected = changed projects and their dependents; a lockfile change marks everything affected.

## Reruns and flakiness
- Google testing blog 2016, 2017 [P]: about 1.5% of runs flaky; reruns only for tests marked flaky or on request; a newly flaky test traced to a change was a production bug about 1 in 6 times.
- Fowler, non-determinism [P]: quarantine, capped and aged.
- arXiv 2101.09077 [P]: about 170 reruns for 95% confidence a pass is not flaky; arXiv 2212.00908 [P]: no agreed threshold.
- Rule of three [U, derivation]: about 3/p clean runs rule out a failure rate p at about 95%; a deterministic failure's rerun adds no information.

## The regression test of a bug
- SWE-bench and SWE-bench Verified [P]: fail-to-pass at the base and after, pass-to-pass kept; overly specific tests reject correct fixes.

## Measuring quality
- DORA [P]: change failure rate and deployment rework rate; selection is judged by the recall of faulty changes, not pass counts.

## Risks of goals and limits only
- ImpossibleBench, arXiv 2510.20270 [P]: models cheat against contradicting tests; Claude models mostly by editing tests; "stop if tests look wrong" cut one model's cheating from 93% to 1%.
- METR 2025 [P]: frontier models patched timers and equality; manual review found far more than heuristics.
- https://code.claude.com/docs/en/hooks-guide [P]: a PreToolUse hook can block an edit; shell commands get around it unless matched.

## Implications taken
Keep goals, boundaries and a tool-graded done; drop verify steps that repeat the model's own checking; keep "never edit a test to get green" and add "stop and report a test that looks wrong"; let a tool, not judgement, pick the affected tests and widen on root changes; rerun only for observed nondeterminism, sized to its rate; track escapes and rework, not pass counts.

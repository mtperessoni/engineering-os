# Plan 073 slice 4b: state at the call ceiling

## Done

- `tools/playbooks/one-rulebook.test.mjs`: SCOPE has feature-development, ticket-tester, pr-review and pr-feedback. Red first: 18 dup-sentence and 10 rule findings.
- KEEP widened: the brief entries (dup-sentence, subagent ceiling) cover every brief of the four folders; the plan-draft brief keeps its labels line; the S0 read-order line of ticket-tester and pr-review stays.
- Cited instead of restated: ticket-tester ceiling hand-over in p1, p2-p4 and p6 (contract §4b); headless in checks-and-proofs ([R-TEST-05]); the deployed-write G-ASK in p1 step 12 (test-plan §5); the SKILL index line; the Context line ([R-CTX-01]); feature-development labels (sheets.md Labels) and the R-ASK-01 part of "When in doubt".
- Contradiction fixed: feature-development ran `validate` in every gate's command, while contract §4 (Calls) says the append prints it and no separate call follows.
- Tests that pinned removed wording now pin the citation and the canonical text: `subagent-rules-across-skills.test.mjs`.
- Commit 49e281e: feature-development keeps its label line.

## Second session (continuation)

- pr-feedback counts rounds as `review: <n>/5` ([R-REV-01]); `loop-caps.test.mjs` pins it and forbids `round <n>/5`, red first.
- Read: pr-review `references/` and `assets/`; feature-development `references/tests.md` and every asset and brief; ticket-tester's briefs and sheets. pr-feedback has no assets.
- Contradictions with contract §4 (Calls) and `shared/outward.md` (Render check) fixed: pr-review step 18 and ticket-tester step 23 ran the render or label check as its own call; the gate's `append --check` now carries the bodies.
- Contradiction with contract §4b fixed: ticket-tester `fix-b-brief.md` handed `process` lines to the main thread; the subagent appends them itself.
- Cited instead of restated: pr-review step 21's final-message labels, label check and `E-Finish-snap` (`shared/final-message.md`).
- Kept, with a reader: the `[R-AGT-02]: goal, ...` brief lines (KEEP list of `one-rulebook.test.mjs`, the same in `_shared` and bug-resolution); pr-review's integrity check (sheet Diff line) and pass time (owner, plan 073); the progress files (main thread's Monitor); the refuter's `review: done` (from `agents/eos-reviewer.md`); feature-development's `Review: n/3` (R-REV-01's 3-round cap for this playbook).
- Tests: `tools/playbooks/*.test.mjs` 371/371 pass; `term-check` exit 0.

## KB after

feature-development SKILL 21.2, references 7.1, assets 18.2; ticket-tester SKILL 8.6, references 74.0, assets 30.7; pr-review SKILL 7.6, references 42.6, assets 13.7; pr-feedback SKILL 10.6.

## Left (gaps for the owner)

- `rules/delivery.md` R-REV-01 says `review: N/5` while granting feature-development 3 rounds; its sheets say `n/3`. A rules question, not edited here.
- EFF-10 (efficiency.md) returns a late fix to review only for auth, permissions, data writes or size; feature-development `references/tests.md` §4 returns any non-test fix. Left as it is: changing review reach is the owner's call.
- Kept on purpose: feature-development's Run records bullets (`it loads no contract machinery` test).

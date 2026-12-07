# Plan 073 slice 4b: state at the call ceiling

## Done

- `tools/playbooks/one-rulebook.test.mjs`: SCOPE has feature-development, ticket-tester, pr-review and pr-feedback. Red first: 18 dup-sentence and 10 rule findings.
- KEEP widened: the brief entries (dup-sentence, subagent ceiling) cover every brief of the four folders; the plan-draft brief keeps its labels line; the S0 read-order line of ticket-tester and pr-review stays.
- Cited instead of restated: ticket-tester ceiling hand-over in p1, p2-p4 and p6 (contract §4b); headless in checks-and-proofs ([R-TEST-05]); the deployed-write G-ASK in p1 step 12 (test-plan §5); the SKILL index line; the Context line ([R-CTX-01]); feature-development labels (sheets.md Labels) and the R-ASK-01 part of "When in doubt".
- Contradiction fixed: feature-development ran `validate` in every gate's command, while contract §4 (Calls) says the append prints it and no separate call follows.
- Tests that pinned removed wording now pin the citation and the canonical text: `subagent-rules-across-skills.test.mjs`.

## Left

- Run `node --test "tools/**/*.test.mjs"` and confirm only the known windowsHide failure remains.
- Contradiction not fixed, pinned by `loop-caps.test.mjs`: pr-feedback says `round <n>/5`, R-REV-01 says `review: N/5`.
- Kept on purpose: feature-development's Run records bullets (`it loads no contract machinery` test: the main thread does not read the run contract).
- Not yet searched: the reference files of pr-review and feature-development's `references/tests.md` for restatements in other words.

## Next step

Fix the pr-feedback round label with its test, then audit the remaining reference files.
